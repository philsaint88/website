// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  processedCreate: vi.fn(),
  processedDelete: vi.fn(),
  subFindFirst: vi.fn(),
  subUpdate: vi.fn(),
  subUpsert: vi.fn(),
  userFindUnique: vi.fn(),
  planFindUnique: vi.fn()
}))

vi.mock('@/lib/env', () => ({
  env: { STRIPE_SECRET_KEY: 'sk_test_key', STRIPE_WEBHOOK_SECRET: 'whsec_test' },
  appUrl: () => 'http://localhost:3000'
}))
vi.mock('stripe', () => ({
  default: vi.fn(() => ({ webhooks: { constructEvent: mocks.constructEvent } }))
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    processedWebhookEvent: {
      create: mocks.processedCreate,
      delete: mocks.processedDelete
    },
    userSubscription: {
      findFirst: mocks.subFindFirst,
      update: mocks.subUpdate,
      upsert: mocks.subUpsert
    },
    user: { findUnique: mocks.userFindUnique },
    subscriptionPlan: { findUnique: mocks.planFindUnique }
  }
}))

import { POST } from '../route'

function request() {
  return new Request('http://localhost/api/webhooks/stripe', {
    method: 'POST',
    headers: { 'stripe-signature': 'sig' },
    body: '{}'
  })
}

const event = { id: 'evt_1', type: 'checkout.session.completed', data: { object: {} } }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.constructEvent.mockReturnValue(event)
  mocks.processedCreate.mockResolvedValue({})
  mocks.processedDelete.mockResolvedValue({})
  mocks.subFindFirst.mockResolvedValue(null)
  mocks.subUpdate.mockResolvedValue({})
  mocks.subUpsert.mockResolvedValue({})
})

describe('POST /api/webhooks/stripe', () => {
  it('rejects an invalid signature', async () => {
    mocks.constructEvent.mockImplementation(() => {
      throw new Error('bad signature')
    })
    const res = await POST(request() as never)
    expect(res.status).toBe(400)
    expect(mocks.processedCreate).not.toHaveBeenCalled()
  })

  it('treats a duplicate event id as a no-op', async () => {
    const { Prisma } = await import('@prisma/client')
    mocks.processedCreate.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: '5.18.0'
      })
    )
    const res = await POST(request() as never)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: true, duplicate: true })
  })

  it('releases the claim and returns 500 when a handler fails', async () => {
    mocks.constructEvent.mockReturnValue({
      id: 'evt_2',
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_1', customer: 'cus_1', status: 'active', metadata: {} } }
    })
    mocks.subFindFirst.mockRejectedValue(new Error('db down'))
    const res = await POST(request() as never)
    expect(res.status).toBe(500)
    expect(mocks.processedDelete).toHaveBeenCalledWith({ where: { id: 'evt_2' } })
  })

  it('activates a subscription from checkout.session.completed', async () => {
    mocks.constructEvent.mockReturnValue({
      id: 'evt_3',
      type: 'checkout.session.completed',
      data: {
        object: {
          metadata: { planId: 'plan_pro', userId: 'u1' },
          customer: 'cus_1',
          subscription: 'sub_1'
        }
      }
    })
    mocks.userFindUnique.mockResolvedValue({ id: 'u1' })
    const res = await POST(request() as never)
    expect(res.status).toBe(200)
    expect(mocks.subUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
        update: expect.objectContaining({ planId: 'plan_pro', status: 'active' })
      })
    )
  })

  it('ignores checkout sessions that cannot be matched to a user or plan', async () => {
    mocks.constructEvent.mockReturnValue({
      id: 'evt_4',
      type: 'checkout.session.completed',
      data: { object: { metadata: {}, customer_details: { email: 'nobody@example.com' } } }
    })
    mocks.userFindUnique.mockResolvedValue(null)
    const res = await POST(request() as never)
    expect(res.status).toBe(200)
    expect(mocks.subUpsert).not.toHaveBeenCalled()
  })

  it('updates status and period end for an existing subscription record', async () => {
    mocks.constructEvent.mockReturnValue({
      id: 'evt_5',
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub_1',
          customer: 'cus_1',
          status: 'active',
          current_period_end: 2000000000,
          metadata: { planId: 'plan_pro' }
        }
      }
    })
    mocks.subFindFirst.mockResolvedValue({ id: 'row_1' })
    const res = await POST(request() as never)
    expect(res.status).toBe(200)
    expect(mocks.subUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'row_1' },
        data: expect.objectContaining({
          status: 'active',
          currentPeriodEnd: new Date(2000000000 * 1000)
        })
      })
    )
  })

  it('recovers the owner from metadata when subscription.created arrives first', async () => {
    mocks.constructEvent.mockReturnValue({
      id: 'evt_6',
      type: 'customer.subscription.created',
      data: {
        object: {
          id: 'sub_1',
          customer: 'cus_1',
          status: 'active',
          current_period_end: 2000000000,
          metadata: { planId: 'plan_pro', userId: 'u1' }
        }
      }
    })
    mocks.userFindUnique.mockResolvedValue({ id: 'u1' })
    mocks.planFindUnique.mockResolvedValue({ id: 'plan_pro' })
    const res = await POST(request() as never)
    expect(res.status).toBe(200)
    expect(mocks.subUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
        create: expect.objectContaining({
          planId: 'plan_pro',
          currentPeriodEnd: new Date(2000000000 * 1000)
        })
      })
    )
  })

  it('marks a subscription canceled on deletion and past_due on invoice failure', async () => {
    mocks.subFindFirst.mockResolvedValue({ id: 'row_1' })
    mocks.constructEvent.mockReturnValue({
      id: 'evt_7',
      type: 'customer.subscription.deleted',
      data: { object: { id: 'sub_1', customer: 'cus_1', status: 'canceled', metadata: {} } }
    })
    await POST(request() as never)
    expect(mocks.subUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'canceled' }) })
    )

    mocks.constructEvent.mockReturnValue({
      id: 'evt_8',
      type: 'invoice.payment_failed',
      data: { object: { customer: 'cus_1', subscription: 'sub_1' } }
    })
    await POST(request() as never)
    expect(mocks.subUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'past_due' } })
    )
  })

  it('reactivates a subscription on invoice.paid', async () => {
    mocks.subFindFirst.mockResolvedValue({ id: 'row_1' })
    mocks.constructEvent.mockReturnValue({
      id: 'evt_9',
      type: 'invoice.paid',
      data: { object: { customer: 'cus_1', subscription: 'sub_1' } }
    })
    await POST(request() as never)
    expect(mocks.subUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'active' } })
    )
  })

  it('accepts unhandled event types', async () => {
    mocks.constructEvent.mockReturnValue({
      id: 'evt_10',
      type: 'customer.created',
      data: { object: {} }
    })
    const res = await POST(request() as never)
    expect(res.status).toBe(200)
  })
})
