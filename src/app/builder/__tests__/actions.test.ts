import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOwnedSite: vi.fn(),
  getUserAllowedFeatures: vi.fn(),
  generateUniqueSiteSlug: vi.fn(),
  recordMetric: vi.fn(),
  revalidatePath: vi.fn(),
  site: { create: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
  page: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    upsert: vi.fn(),
    findMany: vi.fn(),
    deleteMany: vi.fn()
  },
  siteVersion: { findFirst: vi.fn(), create: vi.fn() },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn()
}))

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/authz', () => ({
  requireUser: mocks.requireUser,
  getOwnedSite: mocks.getOwnedSite
}))
vi.mock('@/lib/billing', () => ({ getUserAllowedFeatures: mocks.getUserAllowedFeatures }))
vi.mock('@/lib/slug', () => ({ generateUniqueSiteSlug: mocks.generateUniqueSiteSlug }))
vi.mock('@/lib/metrics', () => ({ recordMetric: mocks.recordMetric }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: mocks.site,
    page: mocks.page,
    siteVersion: mocks.siteVersion,
    auditLog: mocks.auditLog,
    $transaction: mocks.$transaction
  }
}))

import {
  savePage,
  publishSite,
  unpublishSite,
  restoreVersion,
  createPage,
  deletePage
} from '../actions'
import type { BuilderNode } from '@/components/builder/types'

const user = { id: 'u1', email: 'owner@example.com', name: 'Owner', role: 'CUSTOMER' as const }
const site = { id: 's1', name: 'Acme', slug: 'acme', published: false, publishedAt: null }
const textNode: BuilderNode = { id: 'n1', type: 'text', props: { content: 'Hello' } }
const quoteNode: BuilderNode = { id: 'n2', type: 'quote', props: { content: 'Wise' } }
const now = new Date('2026-01-01T00:00:00.000Z')

beforeEach(() => {
  vi.clearAllMocks()
  mocks.requireUser.mockResolvedValue(user)
  mocks.getUserAllowedFeatures.mockResolvedValue(['text', 'heading', 'button', 'image', 'list'])
  mocks.getOwnedSite.mockResolvedValue(site)
  mocks.generateUniqueSiteSlug.mockResolvedValue('site-slug')
  mocks.auditLog.create.mockResolvedValue({})
  mocks.$transaction.mockImplementation(async (arg: unknown) =>
    typeof arg === 'function' ? arg(mocks) : Promise.all(arg as Promise<unknown>[])
  )
})

describe('savePage', () => {
  it('rejects malformed node payloads', async () => {
    const result = await savePage({ siteId: 's1', nodes: [{ id: '', type: 'text' }] })
    expect(result).toEqual({ ok: false, error: 'Invalid page content' })
    expect(mocks.getOwnedSite).not.toHaveBeenCalled()
  })

  it('rejects block types outside the user plan', async () => {
    mocks.getUserAllowedFeatures.mockResolvedValue(['text'])
    const result = await savePage({ siteId: 's1', nodes: [quoteNode] })
    expect(result).toMatchObject({ ok: false })
    expect(result.ok === false && result.error).toMatch(/plan/i)
    expect(mocks.page.findFirst).not.toHaveBeenCalled()
  })

  it('rejects invalid page paths', async () => {
    const result = await savePage({ siteId: 's1', nodes: [textNode], path: '/bad path' })
    expect(result).toEqual({ ok: false, error: 'Invalid page path' })
  })

  it('creates a new site and home page when no siteId is given', async () => {
    mocks.site.create.mockResolvedValue({ id: 's2', name: 'My Site', slug: 'my-site' })
    mocks.page.findFirst.mockResolvedValue(null)
    mocks.page.create.mockResolvedValue({ updatedAt: now })

    const result = await savePage({ nodes: [textNode] })
    expect(result).toEqual({ ok: true, siteId: 's2', updatedAt: now.toISOString() })
    expect(mocks.site.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ ownerId: 'u1' }) })
    )
  })

  it('returns 404 when the site is not owned', async () => {
    mocks.getOwnedSite.mockResolvedValue(null)
    expect(await savePage({ siteId: 'other', nodes: [textNode] })).toEqual({
      ok: false,
      error: 'Not found'
    })
  })

  it('flags a conflict when the draft changed since the client loaded it', async () => {
    mocks.page.findFirst.mockResolvedValue({ id: 'p1', updatedAt: new Date(now.getTime() + 1000) })
    const result = await savePage({
      siteId: 's1',
      nodes: [textNode],
      baseUpdatedAt: now.toISOString()
    })
    expect(result).toMatchObject({ ok: false, conflict: true })
  })

  it('writes conditionally on the expected updatedAt and returns the new token', async () => {
    mocks.page.findFirst.mockResolvedValue({ id: 'p1', updatedAt: now })
    mocks.page.updateMany.mockResolvedValue({ count: 1 })
    const updated = new Date(now.getTime() + 5000)
    mocks.page.findUniqueOrThrow.mockResolvedValue({ updatedAt: updated })

    const result = await savePage({
      siteId: 's1',
      nodes: [textNode],
      baseUpdatedAt: now.toISOString()
    })
    expect(result).toEqual({ ok: true, siteId: 's1', updatedAt: updated.toISOString() })
    expect(mocks.page.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'p1', updatedAt: now } })
    )
  })

  it('reports a conflict when a concurrent save wins the conditional write', async () => {
    mocks.page.findFirst.mockResolvedValue({ id: 'p1', updatedAt: now })
    mocks.page.updateMany.mockResolvedValue({ count: 0 })
    const result = await savePage({
      siteId: 's1',
      nodes: [textNode],
      baseUpdatedAt: now.toISOString()
    })
    expect(result).toMatchObject({ ok: false, conflict: true })
  })

  it('force-writes when baseUpdatedAt is null', async () => {
    mocks.page.findFirst.mockResolvedValue({ id: 'p1', updatedAt: now })
    mocks.page.update.mockResolvedValue({ updatedAt: now })
    const result = await savePage({
      siteId: 's1',
      nodes: [textNode],
      baseUpdatedAt: null
    })
    expect(result.ok).toBe(true)
    expect(mocks.page.update).toHaveBeenCalled()
  })

  it('saves a non-home page path', async () => {
    mocks.page.findFirst.mockResolvedValue(null)
    mocks.page.create.mockResolvedValue({ updatedAt: now })
    await savePage({ siteId: 's1', nodes: [textNode], path: 'About' })
    expect(mocks.page.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { siteId: 's1', path: '/about' } })
    )
  })

  it('returns a generic error when persistence throws', async () => {
    mocks.getOwnedSite.mockRejectedValue(new Error('boom'))
    const result = await savePage({ siteId: 's1', nodes: [textNode] })
    expect(result).toEqual({ ok: false, error: 'Could not save your changes' })
  })
})

describe('createPage / deletePage', () => {
  it('creates a new page when the path is free', async () => {
    mocks.page.findFirst.mockResolvedValue(null)
    mocks.page.create.mockResolvedValue({ updatedAt: now })
    expect(await createPage({ siteId: 's1', path: '/pricing' })).toEqual({
      ok: true,
      path: '/pricing',
      updatedAt: now.toISOString()
    })
  })

  it('rejects duplicate or invalid page paths', async () => {
    expect(await createPage({ siteId: 's1', path: '/bad path' })).toEqual({
      ok: false,
      error: 'Invalid page path'
    })
    mocks.page.findFirst.mockResolvedValue({ id: 'p1' })
    expect(await createPage({ siteId: 's1', path: '/about' })).toMatchObject({ ok: false })
  })

  it('returns not found for a site the user does not own', async () => {
    mocks.getOwnedSite.mockResolvedValue(null)
    expect(await createPage({ siteId: 's1', path: '/about' })).toEqual({
      ok: false,
      error: 'Not found'
    })
  })

  it('refuses to delete the home page', async () => {
    expect(await deletePage({ siteId: 's1', path: '/' })).toEqual({
      ok: false,
      error: 'The home page cannot be deleted.'
    })
  })

  it('deletes an existing page and returns not found when missing', async () => {
    mocks.page.deleteMany.mockResolvedValue({ count: 1 })
    expect(await deletePage({ siteId: 's1', path: '/about' })).toEqual({ ok: true })
    mocks.page.deleteMany.mockResolvedValue({ count: 0 })
    expect(await deletePage({ siteId: 's1', path: '/nope' })).toEqual({
      ok: false,
      error: 'Page not found'
    })
  })
})

describe('publishSite', () => {
  it('publishes a valid site and assigns the next version', async () => {
    mocks.page.findMany.mockResolvedValue([{ path: '/', data: [textNode] }])
    mocks.siteVersion.findFirst.mockResolvedValue({ version: 1 })

    const result = await publishSite({ siteId: 's1' })
    expect(result).toEqual({ ok: true, slug: 'acme' })
    expect(mocks.siteVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ version: 2 }) })
    )
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/acme')
  })

  it('generates a slug when the site does not have one yet', async () => {
    mocks.getOwnedSite.mockResolvedValue({ ...site, slug: null })
    mocks.page.findMany.mockResolvedValue([{ path: '/', data: [textNode] }])
    mocks.siteVersion.findFirst.mockResolvedValue(null)

    const result = await publishSite({ siteId: 's1' })
    expect(result).toEqual({ ok: true, slug: 'site-slug' })
  })

  it('rejects invalid page data', async () => {
    mocks.page.findMany.mockResolvedValue([{ path: '/', data: [{ id: 'x', type: 'bogus' }] }])
    const result = await publishSite({ siteId: 's1' })
    expect(result).toMatchObject({ ok: false })
    expect(mocks.recordMetric).toHaveBeenCalledWith(
      'publish',
      'failure',
      expect.objectContaining({ reason: 'invalid_content' })
    )
  })

  it('rejects publishing blocks the plan does not include', async () => {
    mocks.getUserAllowedFeatures.mockResolvedValue(['text'])
    mocks.page.findMany.mockResolvedValue([{ path: '/', data: [quoteNode] }])
    const result = await publishSite({ siteId: 's1' })
    expect(result.ok === false && result.error).toMatch(/plan/i)
  })

  it('returns not found for unowned sites and generic error on failure', async () => {
    mocks.getOwnedSite.mockResolvedValue(null)
    expect(await publishSite({ siteId: 's1' })).toEqual({ ok: false, error: 'Not found' })
    mocks.getOwnedSite.mockResolvedValue(site)
    mocks.page.findMany.mockRejectedValue(new Error('db down'))
    expect(await publishSite({ siteId: 's1' })).toEqual({
      ok: false,
      error: 'Could not publish your site'
    })
  })

  it('retries a version collision and succeeds', async () => {
    const { Prisma } = await import('@prisma/client')
    mocks.page.findMany.mockResolvedValue([{ path: '/', data: [textNode] }])
    mocks.siteVersion.findFirst.mockResolvedValue({ version: 1 })
    mocks.$transaction
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('duplicate', {
          code: 'P2002',
          clientVersion: '5.18.0'
        })
      )
      .mockResolvedValueOnce([])

    expect(await publishSite({ siteId: 's1' })).toEqual({ ok: true, slug: 'acme' })
    expect(mocks.siteVersion.findFirst).toHaveBeenCalledTimes(2)
  })
})

describe('unpublishSite', () => {
  it('unpublishes and revalidates every known page', async () => {
    mocks.site.update.mockResolvedValue(site)
    mocks.page.findMany.mockResolvedValue([{ path: '/' }, { path: '/about' }])
    expect(await unpublishSite({ siteId: 's1' })).toEqual({ ok: true })
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/acme')
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/acme/about')
  })

  it('returns not found for unowned sites', async () => {
    mocks.getOwnedSite.mockResolvedValue(null)
    expect(await unpublishSite({ siteId: 's1' })).toEqual({ ok: false, error: 'Not found' })
  })
})

describe('restoreVersion', () => {
  it('restores the home snapshot and returns the new updatedAt token', async () => {
    mocks.siteVersion.findFirst.mockResolvedValue({
      snapshot: { pages: [{ path: '/', nodes: [textNode] }] }
    })
    const updated = new Date(now.getTime() + 2000)
    mocks.page.upsert.mockResolvedValue({ updatedAt: updated })

    expect(await restoreVersion({ siteId: 's1', versionId: 'v1' })).toEqual({
      ok: true,
      nodes: [textNode],
      updatedAt: updated.toISOString()
    })
  })

  it('rejects missing, invalid or root-less versions', async () => {
    mocks.siteVersion.findFirst.mockResolvedValue(null)
    expect(await restoreVersion({ siteId: 's1', versionId: 'v1' })).toEqual({
      ok: false,
      error: 'Version not found'
    })

    mocks.siteVersion.findFirst.mockResolvedValue({ snapshot: 'garbage' })
    expect(await restoreVersion({ siteId: 's1', versionId: 'v1' })).toEqual({
      ok: false,
      error: 'That version cannot be restored'
    })

    mocks.siteVersion.findFirst.mockResolvedValue({
      snapshot: { pages: [{ path: '/about', nodes: [] }] }
    })
    expect(await restoreVersion({ siteId: 's1', versionId: 'v1' })).toEqual({
      ok: false,
      error: 'That version has no home page'
    })
  })

  it('returns not found for unowned sites', async () => {
    mocks.getOwnedSite.mockResolvedValue(null)
    expect(await restoreVersion({ siteId: 's1', versionId: 'v1' })).toEqual({
      ok: false,
      error: 'Not found'
    })
  })
})
