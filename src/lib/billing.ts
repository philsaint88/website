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

/** Resolve the block types a user may use, based on their active plan. */
export async function getUserAllowedFeatures(userId: string): Promise<string[]> {
  const sub = await prisma.userSubscription.findUnique({
    where: { userId },
    select: { status: true, currentPeriodEnd: true, plan: { select: { features: true } } }
  })
  if (!isSubscriptionActive(sub)) return [...FREE_FEATURES]
  return sub && sub.plan.features.length > 0 ? sub.plan.features : [...FREE_FEATURES]
}
