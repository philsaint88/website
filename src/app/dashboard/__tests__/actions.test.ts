// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getOwnedSite: vi.fn(),
  siteUpdate: vi.fn(),
  logAudit: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error('redirect'), { digest: `NEXT_REDIRECT;${url}` })
  })
}))

vi.mock('@/lib/authz', () => ({
  getCurrentUser: mocks.getCurrentUser,
  getOwnedSite: mocks.getOwnedSite
}))
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }))
vi.mock('@/lib/prisma', () => ({ prisma: { site: { update: mocks.siteUpdate } } }))
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))

import { renameSite, deleteSite } from '../actions'

const user = { id: 'u1', email: 'u@example.com', name: 'U', role: 'CUSTOMER' as const }
const site = {
  id: 's1',
  name: 'Acme',
  slug: 'acme',
  published: true,
  deletedAt: null as Date | null,
  customDomain: 'acme.test',
  domainVerifyToken: 'tok',
  domainVerifiedAt: new Date()
}

function form(fields: Record<string, string>) {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getCurrentUser.mockResolvedValue(user)
  mocks.getOwnedSite.mockResolvedValue(site)
  mocks.siteUpdate.mockResolvedValue({})
  mocks.logAudit.mockResolvedValue(undefined)
})

describe('renameSite', () => {
  it('redirects unauthenticated users to sign in', async () => {
    mocks.getCurrentUser.mockResolvedValue(null)
    await expect(renameSite(form({ siteId: 's1', name: 'New' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/signin'
    })
  })

  it('validates the name and ownership', async () => {
    await expect(renameSite(form({ siteId: 's1', name: '   ' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard?error=site-name'
    })
    mocks.getOwnedSite.mockResolvedValue(null)
    await expect(renameSite(form({ siteId: 's1', name: 'New' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard?error=site-not-found'
    })
  })

  it('renames the site, audits it and revalidates', async () => {
    await expect(renameSite(form({ siteId: 's1', name: 'New Name' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard?notice=renamed'
    })
    expect(mocks.siteUpdate).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: { name: 'New Name' }
    })
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'site.rename', targetId: 's1' })
    )
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/acme')
  })
})

describe('deleteSite', () => {
  it('soft-deletes an owned site and releases its custom domain', async () => {
    await expect(deleteSite(form({ siteId: 's1' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard?notice=deleted'
    })
    expect(mocks.siteUpdate).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: expect.objectContaining({
        published: false,
        customDomain: null,
        domainVerifyToken: null,
        domainVerifiedAt: null,
        deletedAt: expect.any(Date)
      })
    })
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'site.delete', targetId: 's1' })
    )
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/acme')
  })

  it('is idempotent for an already deleted site', async () => {
    mocks.getOwnedSite.mockResolvedValue({ ...site, deletedAt: new Date() })
    await expect(deleteSite(form({ siteId: 's1' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard?notice=deleted'
    })
    expect(mocks.siteUpdate).not.toHaveBeenCalled()
    expect(mocks.logAudit).not.toHaveBeenCalled()
  })

  it('validates ownership', async () => {
    mocks.getOwnedSite.mockResolvedValue(null)
    await expect(deleteSite(form({ siteId: 's1' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard?error=site-not-found'
    })
  })
})
