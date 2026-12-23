import { describe, it, expect, vi, beforeEach } from 'vitest'

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }))

vi.mock('@/lib/prisma', () => ({
  prisma: { userSubscription: { findUnique } }
}))

import { isSubscriptionActive, getUserAllowedFeatures, FREE_FEATURES } from '@/lib/billing'

beforeEach(() => {
  findUnique.mockReset()
})

describe('isSubscriptionActive', () => {
  it('is false without a subscription', () => {
    expect(isSubscriptionActive(null)).toBe(false)
  })

  it('is true for an active subscription with a future period', () => {
    expect(
      isSubscriptionActive({
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 86_400_000)
      })
    ).toBe(true)
  })

  it('is false once the period has lapsed', () => {
    expect(
      isSubscriptionActive({ status: 'active', currentPeriodEnd: new Date(Date.now() - 1000) })
    ).toBe(false)
  })

  it('is false for a canceled or past_due subscription', () => {
    expect(isSubscriptionActive({ status: 'canceled', currentPeriodEnd: null })).toBe(false)
    expect(isSubscriptionActive({ status: 'past_due', currentPeriodEnd: null })).toBe(false)
  })

  it('treats a null period end as non-expiring', () => {
    expect(isSubscriptionActive({ status: 'trialing', currentPeriodEnd: null })).toBe(true)
  })
})

describe('getUserAllowedFeatures', () => {
  it('falls back to the free features when there is no subscription', async () => {
    findUnique.mockResolvedValue(null)
    expect(await getUserAllowedFeatures('u1')).toEqual([...FREE_FEATURES])
  })

  it('returns the plan features for an active subscription', async () => {
    findUnique.mockResolvedValue({
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 86_400_000),
      plan: { features: ['text', 'button', 'image', 'video'] }
    })
    expect(await getUserAllowedFeatures('u1')).toEqual(['text', 'button', 'image', 'video'])
  })

  it('falls back to the free features when the plan lists none', async () => {
    findUnique.mockResolvedValue({
      status: 'active',
      currentPeriodEnd: null,
      plan: { features: [] }
    })
    expect(await getUserAllowedFeatures('u1')).toEqual([...FREE_FEATURES])
  })

  it('denies paid features once the subscription lapses', async () => {
    findUnique.mockResolvedValue({
      status: 'active',
      currentPeriodEnd: new Date(Date.now() - 1000),
      plan: { features: ['text', 'button', 'image', 'video'] }
    })
    expect(await getUserAllowedFeatures('u1')).toEqual([...FREE_FEATURES])
  })
})
