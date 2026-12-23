'use server'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { requireUser, getOwnedSite } from '@/lib/authz'
import { nodeTreeSchema, siteSnapshotSchema, type BuilderNode } from '@/components/builder/types'
import { generateUniqueSiteSlug } from '@/lib/slug'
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
  baseUpdatedAt
}: {
  siteId?: string
  nodes: unknown
  baseUpdatedAt?: string | null
}): Promise<SavePageResult> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined
  try {
    const user = await requireUser()

    const parsedNodes = nodeTreeSchema.safeParse(nodes)
    if (!parsedNodes.success) {
      return { ok: false, error: 'Invalid page content' }
    }

    let site = siteId ? await getOwnedSite(siteId, user.id) : null
    if (siteId && !site) return { ok: false, error: 'Not found' }
    if (!site) {
      const slug = await generateUniqueSiteSlug('site')
      site = await prisma.site.create({ data: { ownerId: user.id, name: 'My Site', slug } })
    }

    const existing = await prisma.page.findFirst({
      where: { siteId: site.id, path: '/' },
      select: { id: true, updatedAt: true }
    })

    if (existing && baseUpdatedAt && existing.updatedAt.toISOString() !== baseUpdatedAt) {
      return {
        ok: false,
        conflict: true,
        error: 'This draft was saved from another tab or session.'
      }
    }

    const updated = existing
      ? await prisma.page.update({ where: { id: existing.id }, data: { data: parsedNodes.data } })
      : await prisma.page.create({ data: { siteId: site.id, path: '/', data: parsedNodes.data } })

    return { ok: true, siteId: site.id, updatedAt: updated.updatedAt.toISOString() }
  } catch (error) {
    logger.error('save_page_failed', { requestId, error })
    return { ok: false, error: 'Could not save your changes' }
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

    const snapshot = siteSnapshotSchema.parse({ pages: snapshotPages })
    const slug = site.slug ?? (await generateUniqueSiteSlug(site.name, site.id))
    const last = await prisma.siteVersion.findFirst({
      where: { siteId: site.id },
      orderBy: { version: 'desc' },
      select: { version: true }
    })
    const version = (last?.version ?? 0) + 1

    await prisma.$transaction([
      prisma.siteVersion.create({
        data: { siteId: site.id, version, snapshot, label: `Version ${version}` }
      }),
      prisma.site.update({
        where: { id: site.id },
        data: { slug, published: true, publishedAt: new Date() }
      })
    ])

    revalidatePath(`/${slug}`)
    revalidatePath('/dashboard')
    recordMetric('publish', 'success', { requestId, siteId: site.id, slug })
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
    if (site.slug) revalidatePath(`/${site.slug}`)
    revalidatePath('/dashboard')
    return { ok: true }
  } catch (error) {
    logger.error('unpublish_site_failed', { requestId, siteId, error })
    return { ok: false, error: 'Could not unpublish your site' }
  }
}

export type RestoreVersionResult = { ok: true; nodes: BuilderNode[] } | { ok: false; error: string }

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

    await prisma.page.upsert({
      where: { siteId_path: { siteId: site.id, path: '/' } },
      create: { siteId: site.id, path: '/', data: root.nodes },
      update: { data: root.nodes }
    })

    return { ok: true, nodes: root.nodes }
  } catch (error) {
    logger.error('restore_version_failed', { requestId, siteId, versionId, error })
    return { ok: false, error: 'Could not restore that version' }
  }
}
