import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error('redirect'), { digest: `NEXT_REDIRECT;${url}` })
  }),
  notFound: vi.fn(() => {
    throw Object.assign(new Error('not found'), { digest: 'NEXT_NOT_FOUND' })
  })
}))

vi.mock('@/lib/authz', () => ({ getCurrentUser: mocks.getCurrentUser }))
vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
  notFound: mocks.notFound
}))

import { getAdminUser, getAdminActor } from '../admin'

const admin = { id: 'a1', email: 'admin@example.com', name: 'Admin', role: 'ADMIN' as const }
const customer = { id: 'c1', email: 'c@example.com', name: 'C', role: 'CUSTOMER' as const }

beforeEach(() => {
  vi.clearAllMocks()
})

describe('getAdminUser', () => {
  it('redirects anonymous visitors to sign in', async () => {
    mocks.getCurrentUser.mockResolvedValue(null)
    await expect(getAdminUser()).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/signin' })
  })

  it('hides the admin area from non-admins', async () => {
    mocks.getCurrentUser.mockResolvedValue(customer)
    await expect(getAdminUser()).rejects.toMatchObject({ digest: 'NEXT_NOT_FOUND' })
  })

  it('returns admins', async () => {
    mocks.getCurrentUser.mockResolvedValue(admin)
    expect(await getAdminUser()).toEqual(admin)
  })
})

describe('getAdminActor', () => {
  it('returns null for anonymous and customer callers', async () => {
    mocks.getCurrentUser.mockResolvedValue(null)
    expect(await getAdminActor()).toBeNull()
    mocks.getCurrentUser.mockResolvedValue(customer)
    expect(await getAdminActor()).toBeNull()
  })

  it('returns the admin user', async () => {
    mocks.getCurrentUser.mockResolvedValue(admin)
    expect(await getAdminActor()).toEqual(admin)
  })
})
