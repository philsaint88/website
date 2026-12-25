import { notFound, redirect } from 'next/navigation'
import { getCurrentUser, type SessionUser } from '@/lib/authz'
import { hasRole } from '@/lib/roles'

/** Page guard: signed-in admins continue, others get the branded 404. */
export async function getAdminUser(): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  if (!hasRole(user.role, 'ADMIN')) notFound()
  return user
}

/** Action guard: returns null when the caller is not an admin. */
export async function getAdminActor(): Promise<SessionUser | null> {
  const user = await getCurrentUser()
  if (!user || !hasRole(user.role, 'ADMIN')) return null
  return user
}
