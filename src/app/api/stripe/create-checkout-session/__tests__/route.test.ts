// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  planFindUnique: vi.fn(),
  planUpdate: vi.fn(),
  subscriptionFindUnique: vi.fn(),
  recordMetric: vi.fn(),
  pricesCreate: vi.fn(),
  sessionsCreate: vi.fn(),
  env: { STRIPE_SECRET_KEY: 'sk_test_key' } as { STRIPE_SECRET_KEY: string }
}))

vi.mock('@/lib/env', () => ({ env: mocks.env, appUrl: () => 'http://localhost:3000' }))
vi.mock('@/lib/authz', () => ({ getCurrentUser: mocks.getCurrentUser }))
vi.mock('@/lib/metrics', () => ({ recordMetric: mocks.recordMetric }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    subscriptionPlan: { findUnique: mocks.planFindUnique, update: mocks.planUpdate },
    userSubscription: { findUnique: mocks.subscriptionFindUnique }
  }
}))
vi.mock('stripe', () => ({
  default: vi.fn(() => ({
    prices: { create: mocks.pricesCreate },
    checkout: { sessions: { create: mocks.sessionsCreate } }
  }))
}))

import { POST } from '../route'

const user = { id: 'u1', email: 'u@example.com', name: 'U', role: 'CUSTOMER' as const }
const plan = {
  id: 'plan_pro',
  name: 'Pro',
  priceCents: 2900,
  stripePriceId: null as string | null
}

function request(planId: string) {
  const form = new FormData()
  form.set('planId', planId)
  return new Request('http://localhost/api/stripe/create-checkout-session', {
    method: 'POST',
    body: form
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.env.STRIPE_SECRET_KEY = 'sk_test_key'
  mocks.getCurrentUser.mockResolvedValue(user)
  mocks.planFindUnique.mockResolvedValue(plan)
  mocks.subscriptionFindUnique.mockResolvedValue(null)
  mocks.planUpdate.mockResolvedValue({})
  mocks.pricesCreate.mockResolvedValue({ id: 'price_new' })
  mocks.sessionsCreate.mockResolvedValue({ url: 'https://checkout.stripe.test/session' })
})

describe('POST /api/stripe/create-checkout-session', () => {
  it('redirects unauthenticated visitors to sign in', async () => {
    mocks.getCurrentUser.mockResolvedValue(null)
    const res = await POST(request('plan_pro'))
    expect(res.headers.get('location')).toBe('http://localhost:3000/signin')
  })

  it('rejects missing and free plans', async () => {
    mocks.planFindUnique.mockResolvedValueOnce(null)
    expect((await POST(request('nope'))).headers.get('location')).toBe(
      'http://localhost:3000/dashboard?error=invalid-plan'
    )
    mocks.planFindUnique.mockResolvedValueOnce({ ...plan, priceCents: 0 })
    expect((await POST(request('plan_pro'))).headers.get('location')).toBe(
      'http://localhost:3000/dashboard?error=invalid-plan'
    )
  })

  it('fails gracefully when Stripe is not configured', async () => {
    mocks.env.STRIPE_SECRET_KEY = ''
    const res = await POST(request('plan_pro'))
    expect(res.headers.get('location')).toBe('http://localhost:3000/dashboard?error=checkout')
    expect(mocks.recordMetric).toHaveBeenCalledWith(
      'checkout',
      'failure',
      expect.objectContaining({ reason: 'missing_stripe_key' })
    )
  })

  it('creates and persists a Stripe price the first time a plan is checked out', async () => {
    const res = await POST(request('plan_pro'))
    expect(res.headers.get('location')).toBe('https://checkout.stripe.test/session')
    expect(mocks.pricesCreate).toHaveBeenCalledWith(
      expect.objectContaining({ unit_amount: 2900, recurring: { interval: 'month' } })
    )
    expect(mocks.planUpdate).toHaveBeenCalledWith({
      where: { id: 'plan_pro' },
      data: { stripePriceId: 'price_new' }
    })
    expect(mocks.sessionsCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'subscription',
        line_items: [{ price: 'price_new', quantity: 1 }],
        client_reference_id: 'u1'
      })
    )
    expect(mocks.recordMetric).toHaveBeenCalledWith(
      'checkout',
      'success',
      expect.objectContaining({ planId: 'plan_pro' })
    )
  })

  it('reuses the cached price and stored customer on later checkouts', async () => {
    mocks.planFindUnique.mockResolvedValue({ ...plan, stripePriceId: 'price_cached' })
    mocks.subscriptionFindUnique.mockResolvedValue({ stripeCustomerId: 'cus_1' })
    await POST(request('plan_pro'))
    expect(mocks.pricesCreate).not.toHaveBeenCalled()
    expect(mocks.sessionsCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        line_items: [{ price: 'price_cached', quantity: 1 }],
        customer: 'cus_1'
      })
    )
  })

  it('redirects with an error and records a failed metric when Stripe throws', async () => {
    mocks.sessionsCreate.mockRejectedValue(new Error('stripe down'))
    const res = await POST(request('plan_pro'))
    expect(res.headers.get('location')).toBe('http://localhost:3000/dashboard?error=checkout')
    expect(mocks.recordMetric).toHaveBeenCalledWith(
      'checkout',
      'failure',
      expect.objectContaining({ planId: 'plan_pro' })
    )
  })
})
