import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { checkoutSchema } from '@/lib/validation'
import { logger } from '@/lib/logger'
import { appUrl, env } from '@/lib/env'

export async function POST(req: Request) {
  const url = appUrl()

  const user = await getCurrentUser()
  if (!user) return NextResponse.redirect(new URL('/signin', url))

  const formData = await req.formData()
  const parsed = checkoutSchema.safeParse({ planId: formData.get('planId') })
  if (!parsed.success) return NextResponse.redirect(new URL('/dashboard?error=invalid-plan', url))

  const plan = await prisma.subscriptionPlan.findUnique({ where: { id: parsed.data.planId } })
  if (!plan) return NextResponse.redirect(new URL('/dashboard?error=invalid-plan', url))

  if (!env.STRIPE_SECRET_KEY) {
    logger.error('checkout_missing_stripe_key', { planId: plan.id })
    return NextResponse.redirect(new URL('/dashboard?error=checkout', url))
  }

  try {
    const stripe = new Stripe(env.STRIPE_SECRET_KEY)
    const existing = await prisma.userSubscription.findUnique({
      where: { userId: user.id },
      select: { stripeCustomerId: true }
    })
    const price = await stripe.prices.create({
      currency: 'usd',
      unit_amount: plan.priceCents,
      product_data: { name: `Subscription - ${plan.name}` },
      recurring: { interval: 'month' }
    })
    const checkout = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: price.id, quantity: 1 }],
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
    return NextResponse.redirect(checkout.url || url)
  } catch (error) {
    logger.error('checkout_failed', { planId: plan.id, error: String(error) })
    return NextResponse.redirect(new URL('/dashboard?error=checkout', url))
  }
}
