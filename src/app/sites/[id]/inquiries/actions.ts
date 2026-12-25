'use server'

import { revalidatePath } from 'next/cache'
import { requireSiteOwner } from '@/lib/authz'
import { prisma } from '@/lib/prisma'

export async function markInquiryRead(formData: FormData) {
  const siteId = String(formData.get('siteId') ?? '')
  const inquiryId = String(formData.get('inquiryId') ?? '')
  if (!siteId || !inquiryId) return
  await requireSiteOwner(siteId)
  await prisma.siteInquiry.updateMany({
    where: { id: inquiryId, siteId, readAt: null },
    data: { readAt: new Date() }
  })
  revalidatePath(`/sites/${siteId}/inquiries`)
}
