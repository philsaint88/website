'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, getOwnedSite } from '@/lib/authz'
import { logAudit } from '@/lib/audit'
import { siteNameSchema } from '@/lib/validation'

/** Rename an owned site. */
export async function renameSite(formData: FormData): Promise<void> {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const siteId = String(formData.get('siteId') || '')
  const parsed = siteNameSchema.safeParse(formData.get('name'))
  if (!siteId || !parsed.success) redirect('/dashboard?error=site-name')

  const site = await getOwnedSite(siteId, user.id)
  if (!site) redirect('/dashboard?error=site-not-found')

  await prisma.site.update({ where: { id: site.id }, data: { name: parsed.data } })
  await logAudit({
    actorId: user.id,
    action: 'site.rename',
    targetType: 'site',
    targetId: site.id,
    metadata: { from: site.name, to: parsed.data }
  })
  revalidatePath('/dashboard')
  if (site.slug) revalidatePath(`/${site.slug}`)
  redirect('/dashboard?notice=renamed')
}

/**
 * Soft-delete an owned site: it disappears from the dashboard and public
 * routes immediately, and its custom domain is released for reuse. Rows are
 * kept (Site.deletedAt) so data can be recovered from the database.
 */
export async function deleteSite(formData: FormData): Promise<void> {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const siteId = String(formData.get('siteId') || '')
  if (!siteId) redirect('/dashboard?error=site-not-found')

  const site = await getOwnedSite(siteId, user.id)
  if (!site) redirect('/dashboard?error=site-not-found')

  if (!site.deletedAt) {
    await prisma.site.update({
      where: { id: site.id },
      data: {
        deletedAt: new Date(),
        published: false,
        customDomain: null,
        domainVerifyToken: null,
        domainVerifiedAt: null
      }
    })
    if (site.slug) revalidatePath(`/${site.slug}`)
    revalidatePath('/dashboard')
    await logAudit({
      actorId: user.id,
      action: 'site.delete',
      targetType: 'site',
      targetId: site.id,
      metadata: { slug: site.slug, name: site.name }
    })
  }
  redirect('/dashboard?notice=deleted')
}
