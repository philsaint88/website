import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { hasRole, type AppRole } from '@/lib/roles'

export type { AppRole }

export type SessionUser = {
  id: string
  email: string
  name: string | null
  role: AppRole
}

export class AuthzError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'AuthzError'
    this.status = status
  }
}

/** Resolve the current user without throwing. Returns null when unauthenticated. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await auth()
  const email = session?.user?.email
  if (!email) return null
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, role: true, tokenVersion: true }
  })
  if (!user) return null
  // A session minted before the last credential change carries a stale
  // tokenVersion and is treated as revoked.
  if ((session?.user?.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) return null
  return { id: user.id, email: user.email, name: user.name, role: user.role as AppRole }
}

/** Resolve the current user or throw a 401 AuthzError. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) throw new AuthzError(401, 'Unauthorized')
  return user
}

/**
 * Fetch a site only when it belongs to `ownerId`. Returning null (rather than a
 * separate site) makes ownership a precondition of the query itself.
 */
export async function getOwnedSite(siteId: string, ownerId: string) {
  return prisma.site.findFirst({ where: { id: siteId, ownerId } })
}

/** Assert the current user owns `siteId`, or throw 401/404. */
export async function requireSiteOwner(siteId: string) {
  const user = await requireUser()
  const site = await getOwnedSite(siteId, user.id)
  if (!site) throw new AuthzError(404, 'Not found')
  return { user, site }
}

export function userHasRole(user: Pick<SessionUser, 'role'>, minRole: AppRole): boolean {
  return hasRole(user.role, minRole)
}

/** Assert the current user has at least `minRole`, or throw 401/403. */
export async function requireRole(minRole: AppRole): Promise<SessionUser> {
  const user = await requireUser()
  if (!userHasRole(user, minRole)) throw new AuthzError(403, 'Forbidden')
  return user
}
