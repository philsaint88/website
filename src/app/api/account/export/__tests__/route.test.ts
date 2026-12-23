// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  userFindUnique: vi.fn(),
  logAudit: vi.fn()
}))

vi.mock('@/lib/authz', () => ({ getCurrentUser: mocks.getCurrentUser }))
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: mocks.userFindUnique } } }))
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }))

import { GET } from '../route'

const user = { id: 'u1', email: 'u@example.com', name: 'U', role: 'CUSTOMER' as const }

const exportRecord = {
  id: 'u1',
  email: 'u@example.com',
  name: 'U',
  role: 'CUSTOMER',
  emailVerified: new Date('2026-01-01T00:00:00Z'),
  createdAt: new Date('2026-01-01T00:00:00Z'),
  subscription: null,
  sites: [
    {
      id: 's1',
      name: 'Acme',
      slug: 'acme',
      published: true,
      publishedAt: null,
      customDomain: null,
      domainVerifiedAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      pages: [],
      versions: []
    }
  ],
  assets: []
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getCurrentUser.mockResolvedValue(user)
  mocks.userFindUnique.mockResolvedValue(exportRecord)
  mocks.logAudit.mockResolvedValue(undefined)
})

describe('GET /api/account/export', () => {
  it('rejects unauthenticated callers', async () => {
    mocks.getCurrentUser.mockResolvedValue(null)
    const res = await GET()
    expect(res.status).toBe(401)
  })

  it('returns a JSON attachment with owned data and no secrets', async () => {
    const res = await GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toMatch(/attachment; filename="foundry-export-/)
    expect(res.headers.get('cache-control')).toBe('no-store')

    const body = await res.json()
    expect(body.user.email).toBe('u@example.com')
    expect(body.user.sites).toHaveLength(1)
    const serialized = JSON.stringify(body)
    expect(serialized).not.toContain('passwordHash')
    expect(serialized).not.toContain('verificationToken')
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'account.export', actorId: 'u1' })
    )
  })

  it('throttles excessive export requests', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-01T00:00:00Z'))
    const id = `export-${Math.random().toString(36).slice(2)}`
    mocks.getCurrentUser.mockResolvedValue({ ...user, id })
    const statuses: number[] = []
    for (let i = 0; i < 6; i += 1) statuses.push((await GET()).status)
    expect(statuses[5]).toBe(429)
    vi.useRealTimers()
  })
})
