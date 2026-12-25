'use server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getAdminActor } from '@/lib/admin'
import { isAppRole } from '@/lib/roles'
import { logAudit } from '@/lib/audit'

export async function updateUserRole(formData: FormData): Promise<void> {
  const actor = await getAdminActor()
  if (!actor) redirect('/dashboard')
  if (actor.role !== 'SUPERADMIN') redirect('/admin/users?error=forbidden')

  const userId = String(formData.get('userId') || '')
  const role = String(formData.get('role') || '')
  if (!userId || !isAppRole(role)) redirect('/admin/users?error=invalid')
  if (userId === actor.id) redirect('/admin/users?error=self')

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true }
  })
  if (!target) redirect('/admin/users?error=invalid')

  // Never strip the final SUPERADMIN or the app becomes unmanageable.
  if (target.role === 'SUPERADMIN' && role !== 'SUPERADMIN') {
    const superadmins = await prisma.user.count({ where: { role: 'SUPERADMIN' } })
    if (superadmins <= 1) redirect('/admin/users?error=last-superadmin')
  }

  await prisma.user.update({ where: { id: userId }, data: { role } })
  await logAudit({
    actorId: actor.id,
    action: 'user.role_update',
    targetType: 'user',
    targetId: userId,
    metadata: { from: target.role, to: role }
  })
  redirect('/admin/users?saved=1')
}
