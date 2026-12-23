import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { requestIdFromHeaders } from '@/lib/request-id'
import { env } from '@/lib/env'

export async function POST(req: NextRequest) {
  const requestId = requestIdFromHeaders(req.headers)
  const sig = req.headers.get('stripe-signature') || ''
  const buf = await req.text()
  const stripe = new Stripe(env.STRIPE_SECRET_KEY || '')
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(buf, sig, env.STRIPE_WEBHOOK_SECRET || '')
  } catch (error) {
    logger.error('stripe_webhook_invalid_signature', { requestId, error })
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  // Idempotency: claim the event id before doing any work. A second delivery of
  // the same event fails the unique constraint and is reported as a no-op.
  try {
    await prisma.processedWebhookEvent.create({ data: { id: event.id, type: event.type } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      logger.info('stripe_webhook_duplicate', { requestId, eventId: event.id, type: event.type })
      return NextResponse.json({ received: true, duplicate: true })
    }
    logger.error('stripe_webhook_claim_failed', { requestId, eventId: event.id, error })
    return NextResponse.json({ error: 'Could not process event' }, { status: 500 })
  }

  try {
    await handleEvent(event, requestId)
  } catch (error) {
    logger.error('stripe_webhook_failed', {
      requestId,
      eventId: event.id,
      type: event.type,
      error
    })
    // Release the claim so Stripe's retry can reprocess this event.
    await prisma.processedWebhookEvent.delete({ where: { id: event.id } }).catch((releaseError) =>
      logger.warn('stripe_webhook_claim_release_failed', {
        requestId,
        eventId: event.id,
        error: releaseError
      })
    )
    return NextResponse.json({ error: 'Handler failed' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}

async function handleEvent(event: Stripe.Event, requestId?: string): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed':
      await applyCheckoutSession(event.data.object as Stripe.Checkout.Session)
      break
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      await applySubscription(event.data.object as Stripe.Subscription, false)
      break
    case 'customer.subscription.deleted':
      await applySubscription(event.data.object as Stripe.Subscription, true)
      break
    case 'invoice.payment_failed':
      await applyInvoiceFailure(event.data.object as Stripe.Invoice)
      break
    case 'invoice.paid':
      await applyInvoicePaid(event.data.object as Stripe.Invoice)
      break
    default:
      logger.info('stripe_webhook_unhandled', { requestId, type: event.type })
  }
}

/** Stripe fields such as `customer` are either an id string or an object. */
function stripeId(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null
  return typeof value === 'string' ? value : value.id
}

async function applyCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  const planId = String(session.metadata?.planId || '')
  const userId = String(session.metadata?.userId || session.client_reference_id || '')
  const email = String(session.customer_details?.email || session.customer_email || '')

  const user = userId
    ? await prisma.user.findUnique({ where: { id: userId } })
    : email
      ? await prisma.user.findUnique({ where: { email } })
      : null

  if (!user || !planId) {
    logger.warn('stripe_checkout_unmatched', { planId, userId, email })
    return
  }

  const stripeCustomerId = stripeId(session.customer)
  const stripeSubscriptionId = stripeId(session.subscription)

  await prisma.userSubscription.upsert({
    where: { userId: user.id },
    create: { userId: user.id, planId, status: 'active', stripeCustomerId, stripeSubscriptionId },
    update: { planId, status: 'active', stripeCustomerId, stripeSubscriptionId }
  })
}

async function applySubscription(
  subscription: Stripe.Subscription,
  deleted: boolean
): Promise<void> {
  const stripeSubscriptionId = subscription.id
  const stripeCustomerId = stripeId(subscription.customer)
  const status = deleted ? 'canceled' : subscription.status
  const periodEnd = subscription.current_period_end
    ? new Date(subscription.current_period_end * 1000)
    : null

  const record =
    (await prisma.userSubscription.findFirst({ where: { stripeSubscriptionId } })) ??
    (stripeCustomerId
      ? await prisma.userSubscription.findFirst({ where: { stripeCustomerId } })
      : null)

  if (record) {
    await prisma.userSubscription.update({
      where: { id: record.id },
      data: {
        status,
        ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
        stripeSubscriptionId,
        stripeCustomerId,
        ...(subscription.metadata?.planId ? { planId: String(subscription.metadata.planId) } : {})
      }
    })
    return
  }

  // `customer.subscription.created` can arrive before `checkout.session.completed`.
  // Recover the owner from the metadata we attached at checkout so the first
  // webhook already carries the real period end.
  const userId = String(subscription.metadata?.userId || '')
  const planId = String(subscription.metadata?.planId || '')
  if (!userId || !planId) {
    logger.warn('stripe_subscription_unmatched', { stripeSubscriptionId })
    return
  }

  const [user, plan] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
    prisma.subscriptionPlan.findUnique({ where: { id: planId }, select: { id: true } })
  ])
  if (!user || !plan) {
    logger.warn('stripe_subscription_unmatched', { stripeSubscriptionId, userId, planId })
    return
  }

  await prisma.userSubscription.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      planId: plan.id,
      status,
      currentPeriodEnd: periodEnd,
      stripeSubscriptionId,
      stripeCustomerId
    },
    update: {
      planId: plan.id,
      status,
      ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
      stripeSubscriptionId,
      stripeCustomerId
    }
  })
}

async function applyInvoiceFailure(invoice: Stripe.Invoice): Promise<void> {
  const stripeSubscriptionId = stripeId(invoice.subscription)
  const stripeCustomerId = stripeId(invoice.customer)

  const record = stripeSubscriptionId
    ? await prisma.userSubscription.findFirst({ where: { stripeSubscriptionId } })
    : stripeCustomerId
      ? await prisma.userSubscription.findFirst({ where: { stripeCustomerId } })
      : null

  if (!record) {
    logger.warn('stripe_invoice_unmatched', { stripeSubscriptionId })
    return
  }

  await prisma.userSubscription.update({ where: { id: record.id }, data: { status: 'past_due' } })
}

async function applyInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
  const stripeSubscriptionId = stripeId(invoice.subscription)
  const stripeCustomerId = stripeId(invoice.customer)
  if (!stripeSubscriptionId && !stripeCustomerId) return

  const record = stripeSubscriptionId
    ? await prisma.userSubscription.findFirst({ where: { stripeSubscriptionId } })
    : await prisma.userSubscription.findFirst({ where: { stripeCustomerId: stripeCustomerId! } })

  if (!record) return

  await prisma.userSubscription.update({ where: { id: record.id }, data: { status: 'active' } })
}
