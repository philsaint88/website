'use server'
import crypto from 'node:crypto'
import { redirect } from 'next/navigation'
import { AuthError } from 'next-auth'
import { auth, signIn } from '@/auth'
import { prisma } from '@/lib/prisma'
import { getAdminActor } from '@/lib/admin'
import { isAppRole } from '@/lib/roles'
import { logAudit } from '@/lib/audit'

const TOKEN_TTL_MS = 5 * 60 * 1000

/** Start an audited support-impersonation session as `userId`. */
export async function startImpersonation(formData: FormData): Promise<void> {
  const actor = await getAdminActor()
  if (!actor) redirect('/dashboard')

  const userId = String(formData.get('userId') || '')
  if (!userId || userId === actor.id) redirect('/admin/users?error=impersonate')

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, email: true }
  })
  if (!target) redirect('/admin/users?error=impersonate')
  const targetRole = isAppRole(target.role) ? target.role : 'CUSTOMER'
  if (targetRole === 'SUPERADMIN' && actor.role !== 'SUPERADMIN') {
    redirect('/admin/users?error=impersonate')
  }

  // Clean up expired tokens opportunistically.
  await prisma.impersonationToken
    .deleteMany({ where: { expires: { lt: new Date() } } })
    .catch(() => undefined)

  const token = crypto.randomUUID()
  await prisma.impersonationToken.create({
    data: {
      token,
      adminId: actor.id,
      userId: target.id,
      expires: new Date(Date.now() + TOKEN_TTL_MS)
    }
  })
  await logAudit({
    actorId: actor.id,
    action: 'user.impersonate.start',
    targetType: 'user',
    targetId: target.id,
    metadata: { email: target.email }
  })

  try {
    await signIn('impersonate', { token, redirectTo: '/dashboard' })
  } catch (error) {
    if (error instanceof AuthError) redirect('/admin/users?error=impersonate')
    throw error
  }
}

/** Return to the admin account after an impersonation session. */
export async function stopImpersonation(): Promise<void> {
  const session = await auth()
  const adminId = session?.user?.impersonatorId
  if (!adminId) return

  const token = crypto.randomUUID()
  await prisma.impersonationToken.create({
    // A self-targeted token restores the admin session with no impersonator.
    data: {
      token,
      adminId,
      userId: adminId,
      expires: new Date(Date.now() + TOKEN_TTL_MS)
    }
  })
  await logAudit({
    actorId: adminId,
    action: 'user.impersonate.stop',
    targetType: 'user',
    targetId: session?.user?.id
  })

  try {
    await signIn('impersonate', { token, redirectTo: '/admin/users' })
  } catch (error) {
    if (error instanceof AuthError) redirect('/signin?error=invalid')
    throw error
  }
}
