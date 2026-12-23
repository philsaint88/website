import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { resetDatabase, hasTestDatabase } from '@/test/db'
import { POST as webhook } from '@/app/api/webhooks/stripe/route'

const describeDb = hasTestDatabase ? describe : describe.skip
const stripe = new Stripe('sk_test_dummy')
const secret = process.env.STRIPE_WEBHOOK_SECRET ?? 'whsec_test_secret'

function signedRequest(payload: string, signature?: string) {
  return new NextRequest('http://localhost/api/webhooks/stripe', {
    method: 'POST',
    headers: {
      'stripe-signature': signature ?? stripe.webhooks.generateTestHeaderString({ payload, secret })
    },
    body: payload
  })
}

function event(id: string, type: string, object: Record<string, unknown>) {
  return JSON.stringify({ id, object: 'event', type, data: { object } })
}

function checkoutCompletedEvent() {
  return event('evt_test_checkout', 'checkout.session.completed', {
    id: 'cs_test_1',
    object: 'checkout.session',
    metadata: { planId: 'plan_pro' },
    customer: 'cus_1',
    subscription: 'sub_1',
    customer_details: { email: 'buyer@example.com' }
  })
}

const periodEndEpoch = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60

function subscriptionUpdatedEvent() {
  return event('evt_test_sub_updated', 'customer.subscription.updated', {
    id: 'sub_1',
    object: 'subscription',
    customer: 'cus_1',
    status: 'active',
    current_period_end: periodEndEpoch,
    metadata: { planId: 'plan_pro' }
  })
}

function subscriptionDeletedEvent() {
  return event('evt_test_sub_deleted', 'customer.subscription.deleted', {
    id: 'sub_1',
    object: 'subscription',
    customer: 'cus_1',
    status: 'canceled',
    current_period_end: periodEndEpoch,
    metadata: { planId: 'plan_pro' }
  })
}

function invoiceFailedEvent() {
  return event('evt_test_invoice_failed', 'invoice.payment_failed', {
    id: 'in_test_1',
    object: 'invoice',
    customer: 'cus_1',
    subscription: 'sub_1'
  })
}

async function findSubscription() {
  const user = await prisma.user.findUniqueOrThrow({ where: { email: 'buyer@example.com' } })
  return prisma.userSubscription.findUnique({ where: { userId: user.id } })
}

describeDb('POST /api/webhooks/stripe', () => {
  beforeAll(async () => {
    await resetDatabase()
    await prisma.subscriptionPlan.create({
      data: { id: 'plan_pro', name: 'Pro', priceCents: 1900, features: [] }
    })
    await prisma.user.create({
      data: { email: 'buyer@example.com', passwordHash: 'hash', role: 'CUSTOMER' }
    })
  })

  afterEach(async () => {
    // Reset per-test state so event ids do not collide across cases.
    await prisma.processedWebhookEvent.deleteMany()
    await prisma.userSubscription.deleteMany()
  })

  it('rejects a request with an invalid signature', async () => {
    const res = await webhook(signedRequest(checkoutCompletedEvent(), 't=1,v1=deadbeef'))
    expect(res.status).toBe(400)
    expect(await prisma.userSubscription.count()).toBe(0)
  })

  it('activates a subscription when checkout completes', async () => {
    const res = await webhook(signedRequest(checkoutCompletedEvent()))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: true })

    const sub = await findSubscription()
    expect(sub).toMatchObject({
      planId: 'plan_pro',
      status: 'active',
      stripeCustomerId: 'cus_1',
      stripeSubscriptionId: 'sub_1'
    })
  })

  it('treats a replayed event as a no-op', async () => {
    const first = await webhook(signedRequest(checkoutCompletedEvent()))
    expect(await first.json()).toEqual({ received: true })

    const replay = await webhook(signedRequest(checkoutCompletedEvent()))
    expect(replay.status).toBe(200)
    expect(await replay.json()).toEqual({ received: true, duplicate: true })

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'buyer@example.com' } })
    expect(await prisma.userSubscription.count({ where: { userId: user.id } })).toBe(1)
  })

  it('populates currentPeriodEnd from customer.subscription.updated', async () => {
    await webhook(signedRequest(checkoutCompletedEvent()))
    const res = await webhook(signedRequest(subscriptionUpdatedEvent()))
    expect(res.status).toBe(200)

    const sub = await findSubscription()
    expect(sub?.status).toBe('active')
    expect(sub?.currentPeriodEnd?.getTime()).toBe(periodEndEpoch * 1000)
  })

  it('downgrades within one webhook cycle on cancellation', async () => {
    await webhook(signedRequest(checkoutCompletedEvent()))
    await webhook(signedRequest(subscriptionDeletedEvent()))

    const sub = await findSubscription()
    expect(sub?.status).toBe('canceled')
  })

  it('marks the subscription past_due when an invoice fails', async () => {
    await webhook(signedRequest(checkoutCompletedEvent()))
    const res = await webhook(signedRequest(invoiceFailedEvent()))
    expect(res.status).toBe(200)

    const sub = await findSubscription()
    expect(sub?.status).toBe('past_due')
  })
})
