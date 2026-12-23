import { prisma } from '@/lib/prisma'
import { FREE_BLOCK_TYPES } from '@/components/builder/types'

/**
 * Plan features granted when a user has no active subscription. Stays in sync
 * with the block library: every non-premium block is free, premium blocks are
 * unlocked by a paid plan.
 */
export const FREE_FEATURES: string[] = [...FREE_BLOCK_TYPES]

export type SubscriptionState = {
  status: string
  currentPeriodEnd: Date | null
} | null

/**
 * A subscription grants access while its status is active/trialing and its
 * current period has not lapsed. A null `currentPeriodEnd` is treated as
 * non-expiring (Stripe has not reported a period yet).
 */
export function isSubscriptionActive(sub: SubscriptionState): boolean {
  if (!sub) return false
  if (sub.status !== 'active' && sub.status !== 'trialing') return false
  if (sub.currentPeriodEnd && sub.currentPeriodEnd.getTime() <= Date.now()) return false
  return true
}

export type ActivePlan = {
  id: string
  name: string
  features: string[]
}

/**
 * Resolve the user's plan only while the subscription is actually active. A
 * missing, lapsed or non-paying subscription yields null so every caller falls
 * back to the free tier consistently.
 */
export async function getUserActivePlan(userId: string): Promise<ActivePlan | null> {
  const sub = await prisma.userSubscription.findUnique({
    where: { userId },
    select: {
      status: true,
      currentPeriodEnd: true,
      plan: { select: { id: true, name: true, features: true } }
    }
  })
  if (!sub || !isSubscriptionActive(sub)) return null
  return sub.plan
}

/** Resolve the block types a user may use, based on their active plan. */
export async function getUserAllowedFeatures(userId: string): Promise<string[]> {
  const plan = await getUserActivePlan(userId)
  if (!plan || plan.features.length === 0) return [...FREE_FEATURES]
  return plan.features
}
