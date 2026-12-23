import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockAuth = vi.fn()
vi.mock('@/auth', () => ({ auth: () => mockAuth() }))

const findUnique = vi.fn()
const findFirst = vi.fn()
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: (...args: unknown[]) => findUnique(...args) },
    site: { findFirst: (...args: unknown[]) => findFirst(...args) }
  }
}))

import {
  getCurrentUser,
  requireUser,
  requireSiteOwner,
  requireRole,
  userHasRole,
  AuthzError
} from '@/lib/authz'

const customer = { id: 'u1', email: 'user@example.com', name: 'User', role: 'CUSTOMER' }
const admin = { id: 'u2', email: 'admin@example.com', name: 'Admin', role: 'ADMIN' }

beforeEach(() => {
  mockAuth.mockReset()
  findUnique.mockReset()
  findFirst.mockReset()
})

describe('getCurrentUser', () => {
  it('returns null when there is no session', async () => {
    mockAuth.mockResolvedValue(null)
    expect(await getCurrentUser()).toBeNull()
    expect(findUnique).not.toHaveBeenCalled()
  })

  it('returns null when the session has no email', async () => {
    mockAuth.mockResolvedValue({ user: {} })
    expect(await getCurrentUser()).toBeNull()
  })

  it('returns null when the user no longer exists', async () => {
    mockAuth.mockResolvedValue({ user: { email: 'ghost@example.com' } })
    findUnique.mockResolvedValue(null)
    expect(await getCurrentUser()).toBeNull()
  })

  it('returns the resolved user', async () => {
    mockAuth.mockResolvedValue({ user: { email: customer.email } })
    findUnique.mockResolvedValue(customer)
    expect(await getCurrentUser()).toEqual(customer)
  })
})

describe('requireUser', () => {
  it('throws a 401 AuthzError when unauthenticated', async () => {
    mockAuth.mockResolvedValue(null)
    await expect(requireUser()).rejects.toBeInstanceOf(AuthzError)
    await expect(requireUser()).rejects.toMatchObject({ status: 401 })
  })

  it('returns the user when authenticated', async () => {
    mockAuth.mockResolvedValue({ user: { email: customer.email } })
    findUnique.mockResolvedValue(customer)
    expect(await requireUser()).toEqual(customer)
  })
})

describe('requireSiteOwner', () => {
  it('throws 404 when the site is not owned by the caller', async () => {
    mockAuth.mockResolvedValue({ user: { email: customer.email } })
    findUnique.mockResolvedValue(customer)
    findFirst.mockResolvedValue(null)
    await expect(requireSiteOwner('site-1')).rejects.toMatchObject({ status: 404 })
  })

  it('returns the user and site when owned', async () => {
    mockAuth.mockResolvedValue({ user: { email: customer.email } })
    findUnique.mockResolvedValue(customer)
    const site = { id: 'site-1', ownerId: customer.id, name: 'My site', published: false }
    findFirst.mockResolvedValue(site)
    expect(await requireSiteOwner('site-1')).toEqual({ user: customer, site })
  })
})

describe('requireRole', () => {
  it('throws 403 when the role is below the minimum', async () => {
    mockAuth.mockResolvedValue({ user: { email: customer.email } })
    findUnique.mockResolvedValue(customer)
    await expect(requireRole('ADMIN')).rejects.toMatchObject({ status: 403 })
  })

  it('returns the user when the role is sufficient', async () => {
    mockAuth.mockResolvedValue({ user: { email: admin.email } })
    findUnique.mockResolvedValue(admin)
    expect(await requireRole('ADMIN')).toEqual(admin)
  })
})

describe('userHasRole', () => {
  it('delegates to the role ranking', () => {
    expect(userHasRole({ role: 'SUPERADMIN' }, 'ADMIN')).toBe(true)
    expect(userHasRole({ role: 'CUSTOMER' }, 'ADMIN')).toBe(false)
  })
})
