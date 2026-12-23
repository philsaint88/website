/**
 * Role definitions kept dependency-free so they can be imported from type
 * augmentation files and client bundles without pulling in server modules.
 */
export type AppRole = 'SUPERADMIN' | 'ADMIN' | 'CUSTOMER'

const ROLE_RANK: Record<AppRole, number> = { CUSTOMER: 0, ADMIN: 1, SUPERADMIN: 2 }

export function hasRole(role: AppRole, minRole: AppRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minRole]
}

export function isAppRole(value: unknown): value is AppRole {
  return value === 'SUPERADMIN' || value === 'ADMIN' || value === 'CUSTOMER'
}
