// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  subFindUnique: vi.fn(),
  portalCreate: vi.fn(),
  env: { STRIPE_SECRET_KEY: 'sk_test_key' }
}))

vi.mock('@/lib/env', () => ({ env: mocks.env, appUrl: () => 'http://localhost:3000' }))
vi.mock('@/lib/authz', () => ({ getCurrentUser: mocks.getCurrentUser }))
vi.mock('@/lib/prisma', () => ({
  prisma: { userSubscription: { findUnique: mocks.subFindUnique } }
}))
vi.mock('stripe', () => ({
  default: vi.fn(() => ({
    billingPortal: { sessions: { create: mocks.portalCreate } }
  }))
}))

import { POST } from '../route'

const user = { id: 'u1', email: 'u@example.com', name: 'U', role: 'CUSTOMER' as const }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.env.STRIPE_SECRET_KEY = 'sk_test_key'
  mocks.getCurrentUser.mockResolvedValue(user)
  mocks.subFindUnique.mockResolvedValue({ stripeCustomerId: 'cus_1' })
  mocks.portalCreate.mockResolvedValue({ url: 'https://billing.stripe.test/session' })
})

function request() {
  return new Request('http://localhost/api/stripe/create-portal-session', { method: 'POST' })
}

describe('POST /api/stripe/create-portal-session', () => {
  it('redirects unauthenticated visitors to sign in', async () => {
    mocks.getCurrentUser.mockResolvedValue(null)
    const res = await POST(request())
    expect(res.headers.get('location')).toBe('http://localhost:3000/signin')
  })

  it('redirects back when there is no Stripe customer yet', async () => {
    mocks.subFindUnique.mockResolvedValue(null)
    const res = await POST(request())
    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/dashboard?error=no-subscription'
    )
  })

  it('fails gracefully without a Stripe key or when Stripe throws', async () => {
    mocks.env.STRIPE_SECRET_KEY = ''
    expect((await POST(request())).headers.get('location')).toBe(
      'http://localhost:3000/dashboard?error=billing'
    )
    mocks.env.STRIPE_SECRET_KEY = 'sk_test_key'
    mocks.portalCreate.mockRejectedValue(new Error('portal not configured'))
    expect((await POST(request())).headers.get('location')).toBe(
      'http://localhost:3000/dashboard?error=billing'
    )
  })

  it('redirects to the Stripe billing portal', async () => {
    const res = await POST(request())
    expect(res.headers.get('location')).toBe('https://billing.stripe.test/session')
    expect(mocks.portalCreate).toHaveBeenCalledWith(
      expect.objectContaining({ customer: 'cus_1', return_url: 'http://localhost:3000/dashboard' })
    )
  })
})
