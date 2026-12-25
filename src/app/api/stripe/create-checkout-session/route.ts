import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { checkoutSchema } from '@/lib/validation'
import { logger } from '@/lib/logger'
import { recordMetric } from '@/lib/metrics'
import { requestIdFromHeaders } from '@/lib/request-id'
import { appUrl, env } from '@/lib/env'

export async function POST(req: Request) {
  const url = appUrl()
  const requestId = requestIdFromHeaders(req.headers)

  const user = await getCurrentUser()
  if (!user) return NextResponse.redirect(new URL('/signin', url))

  const formData = await req.formData()
  const parsed = checkoutSchema.safeParse({ planId: formData.get('planId') })
  if (!parsed.success) return NextResponse.redirect(new URL('/dashboard?error=invalid-plan', url))

  const plan = await prisma.subscriptionPlan.findUnique({ where: { id: parsed.data.planId } })
  // Free plans need no checkout session; they are the default tier.
  if (!plan || plan.priceCents <= 0) {
    return NextResponse.redirect(new URL('/dashboard?error=invalid-plan', url))
  }

  if (!env.STRIPE_SECRET_KEY) {
    recordMetric('checkout', 'failure', {
      requestId,
      planId: plan.id,
      reason: 'missing_stripe_key'
    })
    logger.error('checkout_missing_stripe_key', { requestId, planId: plan.id })
    return NextResponse.redirect(new URL('/dashboard?error=checkout', url))
  }

  try {
    const stripe = new Stripe(env.STRIPE_SECRET_KEY)
    const existing = await prisma.userSubscription.findUnique({
      where: { userId: user.id },
      select: { stripeCustomerId: true }
    })
    // Reuse the plan's Stripe price; only create one the first time (or after
    // the stored price is cleared) instead of minting a new price per checkout.
    let priceId = plan.stripePriceId
    if (!priceId) {
      const price = await stripe.prices.create({
        currency: 'usd',
        unit_amount: plan.priceCents,
        product_data: { name: `Subscription - ${plan.name}` },
        recurring: { interval: 'month' }
      })
      priceId = price.id
      await prisma.subscriptionPlan.update({
        where: { id: plan.id },
        data: { stripePriceId: priceId }
      })
    }
    const checkout = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      // Reuse the Stripe customer when we already know it, otherwise let Stripe
      // create one from the email supplied at checkout.
      ...(existing?.stripeCustomerId
        ? { customer: existing.stripeCustomerId }
        : { customer_email: user.email }),
      client_reference_id: user.id,
      success_url: `${url}/dashboard?success=true`,
      cancel_url: `${url}/dashboard?canceled=true`,
      metadata: { planId: plan.id, userId: user.id },
      subscription_data: { metadata: { planId: plan.id, userId: user.id } }
    })
    recordMetric('checkout', 'success', { requestId, planId: plan.id, userId: user.id })
    return NextResponse.redirect(checkout.url || url)
  } catch (error) {
    recordMetric('checkout', 'failure', { requestId, planId: plan.id })
    logger.error('checkout_failed', { requestId, planId: plan.id, error })
    return NextResponse.redirect(new URL('/dashboard?error=checkout', url))
  }
}
