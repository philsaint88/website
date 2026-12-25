import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { logger } from '@/lib/logger'
import { requestIdFromHeaders } from '@/lib/request-id'
import { appUrl, env } from '@/lib/env'

export async function POST(req: Request) {
  const url = appUrl()
  const requestId = requestIdFromHeaders(req.headers)

  const user = await getCurrentUser()
  if (!user) return NextResponse.redirect(new URL('/signin', url))

  const subscription = await prisma.userSubscription.findUnique({
    where: { userId: user.id },
    select: { stripeCustomerId: true }
  })
  if (!subscription?.stripeCustomerId) {
    return NextResponse.redirect(new URL('/dashboard?error=no-subscription', url))
  }

  if (!env.STRIPE_SECRET_KEY) {
    logger.error('portal_missing_stripe_key', { requestId, userId: user.id })
    return NextResponse.redirect(new URL('/dashboard?error=billing', url))
  }

  try {
    const stripe = new Stripe(env.STRIPE_SECRET_KEY)
    const session = await stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: `${url}/dashboard`
    })
    return NextResponse.redirect(session.url || `${url}/dashboard`)
  } catch (error) {
    logger.error('portal_failed', { requestId, userId: user.id, error })
    return NextResponse.redirect(new URL('/dashboard?error=billing', url))
  }
}
