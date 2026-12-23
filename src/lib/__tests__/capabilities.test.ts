import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({ getUserActivePlan: vi.fn() }))

vi.mock('@/lib/billing', () => ({
  getUserActivePlan: mocks.getUserActivePlan,
  FREE_FEATURES: ['text', 'heading']
}))

import { getCapabilities } from '../capabilities'

beforeEach(() => {
  mocks.getUserActivePlan.mockReset()
})

describe('getCapabilities', () => {
  it('derives plan features from an active subscription', async () => {
    mocks.getUserActivePlan.mockResolvedValue({
      id: 'plan_pro',
      name: 'Pro',
      features: ['text', 'video']
    })
    expect(await getCapabilities({ id: 'u1', role: 'CUSTOMER' })).toEqual({
      planId: 'plan_pro',
      planName: 'Pro',
      features: ['text', 'video'],
      isPaid: true,
      isAdmin: false,
      isSuperadmin: false
    })
  })

  it('falls back to the free tier when there is no active plan', async () => {
    mocks.getUserActivePlan.mockResolvedValue(null)
    expect(await getCapabilities({ id: 'u1', role: 'ADMIN' })).toEqual({
      planId: null,
      planName: 'Basic',
      features: ['text', 'heading'],
      isPaid: false,
      isAdmin: true,
      isSuperadmin: false
    })
  })

  it('flags superadmins and empty plan feature lists', async () => {
    mocks.getUserActivePlan.mockResolvedValue({ id: 'p', name: 'Team', features: [] })
    const caps = await getCapabilities({ id: 'u2', role: 'SUPERADMIN' })
    expect(caps.isSuperadmin).toBe(true)
    expect(caps.isAdmin).toBe(true)
    expect(caps.features).toEqual(['text', 'heading'])
  })
})
