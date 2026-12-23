// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getAdminActor: vi.fn(),
  planCreate: vi.fn(),
  planFindUnique: vi.fn(),
  planUpdate: vi.fn(),
  logAudit: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error('redirect'), { digest: `NEXT_REDIRECT;${url}` })
  })
}))

vi.mock('@/lib/admin', () => ({ getAdminActor: mocks.getAdminActor }))
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }))
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    subscriptionPlan: {
      create: mocks.planCreate,
      findUnique: mocks.planFindUnique,
      update: mocks.planUpdate
    }
  }
}))

import { createPlan, updatePlan } from '../actions'

const admin = { id: 'a1', email: 'a@example.com', name: 'A', role: 'ADMIN' as const }

function form(fields: Record<string, string>) {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getAdminActor.mockResolvedValue(admin)
  mocks.planCreate.mockResolvedValue({ id: 'p1' })
  mocks.planFindUnique.mockResolvedValue({ priceCents: 2900 })
  mocks.planUpdate.mockResolvedValue({})
  mocks.logAudit.mockResolvedValue(undefined)
})

describe('createPlan', () => {
  it('rejects callers that are not admins and invalid input', async () => {
    mocks.getAdminActor.mockResolvedValue(null)
    await expect(createPlan(form({ name: 'Team', priceCents: '100' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard'
    })
    mocks.getAdminActor.mockResolvedValue(admin)
    await expect(createPlan(form({ name: '', priceCents: '100' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/plans?error=invalid'
    })
    await expect(createPlan(form({ name: 'Team', priceCents: '-5' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/plans?error=invalid'
    })
  })

  it('creates a plan with parsed features and audits it', async () => {
    await expect(
      createPlan(form({ name: ' Team ', priceCents: '4900', features: 'text, video\ntext' }))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/plans?saved=1' })
    expect(mocks.planCreate).toHaveBeenCalledWith({
      data: { name: 'Team', priceCents: 4900, features: ['text', 'video'] },
      select: { id: true }
    })
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'plan.create', targetId: 'p1' })
    )
  })

  it('reports duplicate plan names', async () => {
    mocks.planCreate.mockRejectedValue(new Error('unique'))
    await expect(createPlan(form({ name: 'Pro', priceCents: '100' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/plans?error=exists'
    })
  })
})

describe('updatePlan', () => {
  it('validates the plan id and input', async () => {
    await expect(
      updatePlan(form({ planId: '', name: 'X', priceCents: '100' }))
    ).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/plans?error=invalid'
    })
    mocks.planFindUnique.mockResolvedValue(null)
    await expect(
      updatePlan(form({ planId: 'missing', name: 'X', priceCents: '100' }))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/plans?error=invalid' })
  })

  it('clears the cached Stripe price when the price changes', async () => {
    await expect(
      updatePlan(form({ planId: 'p1', name: 'Pro', priceCents: '3900', features: 'text' }))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/plans?saved=1' })
    expect(mocks.planUpdate).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { name: 'Pro', priceCents: 3900, features: ['text'], stripePriceId: null }
    })
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'plan.update',
        metadata: expect.objectContaining({ priceChanged: true })
      })
    )
  })

  it('keeps the cached Stripe price when the price is unchanged', async () => {
    await expect(
      updatePlan(form({ planId: 'p1', name: 'Pro', priceCents: '2900', features: '' }))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/plans?saved=1' })
    const data = mocks.planUpdate.mock.calls[0][0].data
    expect(data).not.toHaveProperty('stripePriceId')
  })

  it('reports save failures', async () => {
    mocks.planUpdate.mockRejectedValue(new Error('db down'))
    await expect(
      updatePlan(form({ planId: 'p1', name: 'Pro', priceCents: '2900' }))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/plans?error=save' })
  })
})
