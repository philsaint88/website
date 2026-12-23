import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest'

vi.mock('@/lib/authz', () => ({ getCurrentUser: vi.fn() }))
vi.mock('stripe', () => {
  const priceCreate = vi.fn().mockResolvedValue({ id: 'price_test' })
  const sessionCreate = vi.fn().mockResolvedValue({ url: 'https://checkout.stripe.test/session' })
  return {
    default: vi.fn(() => ({
      prices: { create: priceCreate },
      checkout: { sessions: { create: sessionCreate } }
    }))
  }
})

import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { resetDatabase, hasTestDatabase } from '@/test/db'
import { POST as checkout } from '@/app/api/stripe/create-checkout-session/route'

const describeDb = hasTestDatabase ? describe : describe.skip

const user = { id: 'u1', email: 'user@example.com', name: 'User', role: 'CUSTOMER' as const }

function checkoutRequest(planId: string) {
  const form = new FormData()
  form.set('planId', planId)
  return new Request('http://localhost/api/stripe/create-checkout-session', {
    method: 'POST',
    body: form
  })
}

describeDb('POST /api/stripe/create-checkout-session', () => {
  beforeAll(async () => {
    await resetDatabase()
    await prisma.subscriptionPlan.create({
      data: { id: 'plan_pro', name: 'Pro', priceCents: 1900, features: [] }
    })
  })

  afterEach(() => {
    vi.mocked(getCurrentUser).mockReset()
  })

  it('redirects unauthenticated visitors to sign in', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null)
    const res = await checkout(checkoutRequest('plan_pro'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('http://localhost:3000/signin')
  })

  it('redirects back to the dashboard for an unknown plan', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(user)
    const res = await checkout(checkoutRequest('missing-plan'))
    expect(res.headers.get('location')).toBe('http://localhost:3000/dashboard?error=invalid-plan')
  })

  it('creates a Stripe checkout session for a valid plan', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(user)
    const res = await checkout(checkoutRequest('plan_pro'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('https://checkout.stripe.test/session')
  })
})
