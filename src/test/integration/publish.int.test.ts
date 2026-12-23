import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
// The real authz module pulls in next-auth (which needs the Next bundler), so
// stub the two functions the actions use. Ownership is still enforced by the
// stubbed `getOwnedSite` query.
vi.mock('@/lib/authz', async () => {
  const { prisma } = await import('@/lib/prisma')
  return {
    requireUser: async () => ({
      id: 'u1',
      email: 'owner@example.com',
      name: 'Owner',
      role: 'CUSTOMER'
    }),
    getOwnedSite: (siteId: string, ownerId: string) =>
      prisma.site.findFirst({ where: { id: siteId, ownerId } })
  }
})

import { prisma } from '@/lib/prisma'
import { resetDatabase, hasTestDatabase } from '@/test/db'
import { publishSite, unpublishSite, restoreVersion } from '@/app/builder/actions'
import { siteSnapshotSchema, type BuilderNode } from '@/components/builder/types'

const describeDb = hasTestDatabase ? describe : describe.skip

const nodesV1: BuilderNode[] = [{ id: 'n1', type: 'text', props: { content: 'Version one' } }]
const nodesV2: BuilderNode[] = [{ id: 'n1', type: 'text', props: { content: 'Version two' } }]

async function createSiteWithDraft(nodes: BuilderNode[]) {
  const site = await prisma.site.create({
    data: { ownerId: 'u1', name: 'Acme', slug: `acme-${Math.random().toString(36).slice(2, 8)}` }
  })
  await prisma.page.create({ data: { siteId: site.id, path: '/', data: nodes } })
  return site
}

async function latestSnapshotNodes(siteId: string) {
  const version = await prisma.siteVersion.findFirstOrThrow({
    where: { siteId },
    orderBy: { version: 'desc' }
  })
  const parsed = siteSnapshotSchema.parse(version.snapshot)
  return parsed.pages.find((page) => page.path === '/')?.nodes ?? []
}

describeDb('publishing pipeline', () => {
  beforeEach(async () => {
    await resetDatabase()
    await prisma.user.create({
      data: { id: 'u1', email: 'owner@example.com', passwordHash: 'hash', role: 'CUSTOMER' }
    })
  })

  it('publishing produces a shareable slug and flips the site live', async () => {
    const site = await createSiteWithDraft(nodesV1)
    const result = await publishSite({ siteId: site.id })

    expect(result.ok).toBe(true)
    expect(result.ok && result.slug).toBe(site.slug)

    const updated = await prisma.site.findUniqueOrThrow({ where: { id: site.id } })
    expect(updated.published).toBe(true)
    expect(updated.publishedAt).not.toBeNull()
    expect(await prisma.siteVersion.count({ where: { siteId: site.id } })).toBe(1)
    expect(await latestSnapshotNodes(site.id)).toEqual(nodesV1)
  })

  it('editing a draft does not change the live site until re-published', async () => {
    const site = await createSiteWithDraft(nodesV1)
    await publishSite({ siteId: site.id })

    // Draft edit after publishing.
    await prisma.page.updateMany({ where: { siteId: site.id }, data: { data: nodesV2 } })
    expect(await latestSnapshotNodes(site.id)).toEqual(nodesV1)

    // Re-publishing captures the new draft as a new version.
    await publishSite({ siteId: site.id })
    expect(await prisma.siteVersion.count({ where: { siteId: site.id } })).toBe(2)
    expect(await latestSnapshotNodes(site.id)).toEqual(nodesV2)
  })

  it('unpublishing removes public access immediately', async () => {
    const site = await createSiteWithDraft(nodesV1)
    await publishSite({ siteId: site.id })

    const result = await unpublishSite({ siteId: site.id })
    expect(result.ok).toBe(true)

    const updated = await prisma.site.findUniqueOrThrow({ where: { id: site.id } })
    expect(updated.published).toBe(false)
  })

  it('restores a previous version into the draft', async () => {
    const site = await createSiteWithDraft(nodesV1)
    await publishSite({ siteId: site.id })
    await prisma.page.updateMany({ where: { siteId: site.id }, data: { data: nodesV2 } })
    await publishSite({ siteId: site.id })

    const firstVersion = await prisma.siteVersion.findFirstOrThrow({
      where: { siteId: site.id },
      orderBy: { version: 'asc' }
    })
    const result = await restoreVersion({ siteId: site.id, versionId: firstVersion.id })

    expect(result.ok).toBe(true)
    expect(result.ok && result.nodes).toEqual(nodesV1)

    const page = await prisma.page.findFirstOrThrow({ where: { siteId: site.id, path: '/' } })
    expect(page.data).toEqual(nodesV1)
  })
})
