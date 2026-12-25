'use server'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUser, getOwnedSite } from '@/lib/authz'
import { nodeTreeSchema, siteSnapshotSchema, type BuilderNode } from '@/components/builder/types'
import { generateUniqueSiteSlug } from '@/lib/slug'
import { getUserAllowedFeatures } from '@/lib/billing'
import { logAudit } from '@/lib/audit'
import { normalizePagePath } from '@/lib/pages'
import { logger } from '@/lib/logger'
import { recordMetric } from '@/lib/metrics'
import { REQUEST_ID_HEADER } from '@/lib/request-id'

export type SavePageResult =
  { ok: true; siteId: string; updatedAt: string } | { ok: false; error: string; conflict?: boolean }

/**
 * Persist the draft page tree.
 *
 * `baseUpdatedAt` is the `updatedAt` the client last saw for this page. When it
 * no longer matches the row (i.e. another tab/session saved in between) the save
 * is rejected with `conflict: true` so the UI can ask the user how to resolve it
 * instead of silently clobbering the other change. Pass `null` to force-write.
 */
export async function savePage({
  siteId,
  nodes,
  baseUpdatedAt,
  path
}: {
  siteId?: string
  nodes: unknown
  baseUpdatedAt?: string | null
  path?: string
}): Promise<SavePageResult> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined
  const pagePath = normalizePagePath(path ?? '/')
  if (!pagePath) return { ok: false, error: 'Invalid page path' }
  try {
    const user = await requireUser()

    const parsedNodes = nodeTreeSchema.safeParse(nodes)
    if (!parsedNodes.success) {
      return { ok: false, error: 'Invalid page content' }
    }

    // Plan gating is enforced here as well as in the palette: a client can
    // always send a hand-crafted payload, so premium block types must be
    // rejected server-side before they are persisted or published.
    const allowed = await getUserAllowedFeatures(user.id)
    if (parsedNodes.data.some((node) => !allowed.includes(node.type))) {
      return { ok: false, error: 'Your plan does not include one of these block types.' }
    }

    let site = siteId ? await getOwnedSite(siteId, user.id) : null
    if (siteId && !site) return { ok: false, error: 'Not found' }
    if (!site) {
      const slug = await generateUniqueSiteSlug('site')
      site = await prisma.site.create({ data: { ownerId: user.id, name: 'My Site', slug } })
    }

    const existing = await prisma.page.findFirst({
      where: { siteId: site.id, path: pagePath },
      select: { id: true, updatedAt: true }
    })

    if (existing && baseUpdatedAt && existing.updatedAt.toISOString() !== baseUpdatedAt) {
      return {
        ok: false,
        conflict: true,
        error: 'This draft was saved from another tab or session.'
      }
    }

    let updated: { updatedAt: Date }
    if (!existing) {
      updated = await prisma.page.create({
        data: { siteId: site.id, path: pagePath, data: parsedNodes.data },
        select: { updatedAt: true }
      })
    } else if (baseUpdatedAt) {
      // Conditional write closes the race between the conflict check above and
      // the update: a concurrent save bumps updatedAt and makes this match zero.
      const result = await prisma.page.updateMany({
        where: { id: existing.id, updatedAt: new Date(baseUpdatedAt) },
        data: { data: parsedNodes.data }
      })
      if (result.count === 0) {
        return {
          ok: false,
          conflict: true,
          error: 'This draft was saved from another tab or session.'
        }
      }
      updated = await prisma.page.findUniqueOrThrow({
        where: { id: existing.id },
        select: { updatedAt: true }
      })
    } else {
      updated = await prisma.page.update({
        where: { id: existing.id },
        data: { data: parsedNodes.data },
        select: { updatedAt: true }
      })
    }

    return { ok: true, siteId: site.id, updatedAt: updated.updatedAt.toISOString() }
  } catch (error) {
    logger.error('save_page_failed', { requestId, error })
    return { ok: false, error: 'Could not save your changes' }
  }
}

export type CreatePageResult =
  { ok: true; path: string; updatedAt: string } | { ok: false; error: string }

/** Add a new empty page to a site. The home page ('/') always already exists. */
export async function createPage({
  siteId,
  path,
  nodes = []
}: {
  siteId: string
  path: string
  nodes?: unknown
}): Promise<CreatePageResult> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined
  const pagePath = normalizePagePath(path)
  if (!pagePath) return { ok: false, error: 'Invalid page path' }
  try {
    const user = await requireUser()
    const site = await getOwnedSite(siteId, user.id)
    if (!site) return { ok: false, error: 'Not found' }

    const parsedNodes = nodeTreeSchema.safeParse(nodes)
    if (!parsedNodes.success) return { ok: false, error: 'Invalid page content' }
    const allowed = await getUserAllowedFeatures(user.id)
    if (parsedNodes.data.some((node) => !allowed.includes(node.type))) {
      return { ok: false, error: 'Your plan does not include one of these block types.' }
    }

    const existing = await prisma.page.findFirst({
      where: { siteId: site.id, path: pagePath },
      select: { id: true }
    })
    if (existing) return { ok: false, error: 'A page with that path already exists.' }

    const created = await prisma.page.create({
      data: { siteId: site.id, path: pagePath, data: parsedNodes.data },
      select: { updatedAt: true }
    })
    return { ok: true, path: pagePath, updatedAt: created.updatedAt.toISOString() }
  } catch (error) {
    logger.error('create_page_failed', { requestId, siteId, path, error })
    return { ok: false, error: 'Could not create the page' }
  }
}

export type DeletePageResult = { ok: true } | { ok: false; error: string }

/** Remove a non-home page from a site's draft. */
export async function deletePage({
  siteId,
  path
}: {
  siteId: string
  path: string
}): Promise<DeletePageResult> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined
  const pagePath = normalizePagePath(path)
  if (!pagePath) return { ok: false, error: 'Invalid page path' }
  if (pagePath === '/') return { ok: false, error: 'The home page cannot be deleted.' }
  try {
    const user = await requireUser()
    const site = await getOwnedSite(siteId, user.id)
    if (!site) return { ok: false, error: 'Not found' }

    const result = await prisma.page.deleteMany({
      where: { siteId: site.id, path: pagePath }
    })
    if (result.count === 0) return { ok: false, error: 'Page not found' }
    revalidatePath('/dashboard')
    return { ok: true }
  } catch (error) {
    logger.error('delete_page_failed', { requestId, siteId, path, error })
    return { ok: false, error: 'Could not delete the page' }
  }
}

export type PublishResult = { ok: true; slug: string } | { ok: false; error: string }

/**
 * Snapshot the current page tree into a new immutable `SiteVersion` and flip the
 * site to published. Drafts continue to live in `Page` and never reach the
 * public route until the next publish.
 */
export async function publishSite({ siteId }: { siteId: string }): Promise<PublishResult> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined
  try {
    const user = await requireUser()
    const site = await getOwnedSite(siteId, user.id)
    if (!site) return { ok: false, error: 'Not found' }

    const pages = await prisma.page.findMany({
      where: { siteId: site.id },
      select: { path: true, data: true },
      orderBy: { path: 'asc' }
    })

    const snapshotPages: { path: string; nodes: BuilderNode[] }[] = []
    for (const page of pages) {
      const parsed = nodeTreeSchema.safeParse(page.data)
      if (!parsed.success) {
        recordMetric('publish', 'failure', {
          requestId,
          siteId: site.id,
          reason: 'invalid_content'
        })
        logger.warn('publish_invalid_page_data', { requestId, siteId: site.id, path: page.path })
        return { ok: false, error: 'This site has invalid content and cannot be published' }
      }
      snapshotPages.push({ path: page.path, nodes: parsed.data })
    }

    const allowed = await getUserAllowedFeatures(user.id)
    if (snapshotPages.some((page) => page.nodes.some((node) => !allowed.includes(node.type)))) {
      recordMetric('publish', 'failure', {
        requestId,
        siteId: site.id,
        reason: 'plan_blocked'
      })
      return {
        ok: false,
        error: 'Your plan does not include one of the blocks in this site.'
      }
    }

    const snapshot = siteSnapshotSchema.parse({ pages: snapshotPages })
    const slug = site.slug ?? (await generateUniqueSiteSlug(site.name, site.id))

    // Allocate the next version inside a transaction and retry on a concurrent
    // publish colliding on the (siteId, version) unique constraint.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const last = await prisma.siteVersion.findFirst({
        where: { siteId: site.id },
        orderBy: { version: 'desc' },
        select: { version: true }
      })
      const version = (last?.version ?? 0) + 1
      try {
        await prisma.$transaction([
          prisma.siteVersion.create({
            data: { siteId: site.id, version, snapshot, label: `Version ${version}` }
          }),
          prisma.site.update({
            where: { id: site.id },
            data: { slug, published: true, publishedAt: new Date() }
          })
        ])
        break
      } catch (error) {
        const uniqueCollision =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
        if (uniqueCollision && attempt < 2) continue
        throw error
      }
    }

    revalidatePath(`/${slug}`)
    for (const page of snapshotPages) {
      if (page.path !== '/') revalidatePath(`/${slug}${page.path}`)
    }
    revalidatePath('/dashboard')
    recordMetric('publish', 'success', { requestId, siteId: site.id, slug })
    await logAudit({
      actorId: user.id,
      action: 'site.publish',
      targetType: 'site',
      targetId: site.id,
      metadata: { slug, pages: snapshotPages.length }
    })
    return { ok: true, slug }
  } catch (error) {
    recordMetric('publish', 'failure', { requestId, siteId, reason: 'error' })
    logger.error('publish_site_failed', { requestId, siteId, error })
    return { ok: false, error: 'Could not publish your site' }
  }
}

export type UnpublishResult = { ok: true } | { ok: false; error: string }

/** Remove public access immediately; the version history is kept. */
export async function unpublishSite({ siteId }: { siteId: string }): Promise<UnpublishResult> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined
  try {
    const user = await requireUser()
    const site = await getOwnedSite(siteId, user.id)
    if (!site) return { ok: false, error: 'Not found' }

    await prisma.site.update({ where: { id: site.id }, data: { published: false } })
    if (site.slug) {
      revalidatePath(`/${site.slug}`)
      const pages = await prisma.page.findMany({
        where: { siteId: site.id },
        select: { path: true }
      })
      for (const page of pages) {
        if (page.path !== '/') revalidatePath(`/${site.slug}${page.path}`)
      }
    }
    revalidatePath('/dashboard')
    await logAudit({
      actorId: user.id,
      action: 'site.unpublish',
      targetType: 'site',
      targetId: site.id,
      metadata: { slug: site.slug }
    })
    return { ok: true }
  } catch (error) {
    logger.error('unpublish_site_failed', { requestId, siteId, error })
    return { ok: false, error: 'Could not unpublish your site' }
  }
}

export type RestoreVersionResult =
  { ok: true; nodes: BuilderNode[]; updatedAt: string } | { ok: false; error: string }

/**
 * Load a historical snapshot back into the draft page tree. The live site is
 * untouched until the user publishes again.
 */
export async function restoreVersion({
  siteId,
  versionId
}: {
  siteId: string
  versionId: string
}): Promise<RestoreVersionResult> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined
  try {
    const user = await requireUser()
    const site = await getOwnedSite(siteId, user.id)
    if (!site) return { ok: false, error: 'Not found' }

    const version = await prisma.siteVersion.findFirst({
      where: { id: versionId, siteId: site.id },
      select: { snapshot: true }
    })
    if (!version) return { ok: false, error: 'Version not found' }

    const parsed = siteSnapshotSchema.safeParse(version.snapshot)
    if (!parsed.success) return { ok: false, error: 'That version cannot be restored' }

    const root = parsed.data.pages.find((page) => page.path === '/')
    if (!root) return { ok: false, error: 'That version has no home page' }

    const page = await prisma.page.upsert({
      where: { siteId_path: { siteId: site.id, path: '/' } },
      create: { siteId: site.id, path: '/', data: root.nodes },
      update: { data: root.nodes },
      select: { updatedAt: true }
    })

    await logAudit({
      actorId: user.id,
      action: 'site.version_restore',
      targetType: 'site',
      targetId: site.id,
      metadata: { versionId }
    })
    // Return the new concurrency token so the next autosave does not treat this
    // restore as a conflicting edit from another session.
    return { ok: true, nodes: root.nodes, updatedAt: page.updatedAt.toISOString() }
  } catch (error) {
    logger.error('restore_version_failed', { requestId, siteId, versionId, error })
    return { ok: false, error: 'Could not restore that version' }
  }
}
