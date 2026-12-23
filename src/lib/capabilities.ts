import { FREE_FEATURES, getUserActivePlan } from '@/lib/billing'
import { hasRole, type AppRole } from '@/lib/roles'

/**
 * Single place that turns a user (role + active plan) into effective
 * capabilities. UI navigation, plan gating and admin access all read from here
 * so role/plan rules cannot drift apart.
 */
export type Capabilities = {
  planId: string | null
  planName: string
  features: string[]
  isPaid: boolean
  isAdmin: boolean
  isSuperadmin: boolean
}

export async function getCapabilities(user: { id: string; role: AppRole }): Promise<Capabilities> {
  const plan = await getUserActivePlan(user.id)
  const isPaid = Boolean(plan)
  return {
    planId: plan?.id ?? null,
    planName: plan?.name ?? 'Basic',
    features: plan && plan.features.length > 0 ? plan.features : [...FREE_FEATURES],
    isPaid,
    isAdmin: hasRole(user.role, 'ADMIN'),
    isSuperadmin: user.role === 'SUPERADMIN'
  }
}
