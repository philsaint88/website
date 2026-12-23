'use server'
import { promises as dns } from 'node:dns'
import crypto from 'node:crypto'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, getOwnedSite } from '@/lib/authz'
import { normalizeDomain, appHosts, verificationRecordName, txtRecordsContain } from '@/lib/domains'
import { logger } from '@/lib/logger'
import { logAudit } from '@/lib/audit'

async function ownedSite(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const siteId = String(formData.get('siteId') || '')
  const site = siteId ? await getOwnedSite(siteId, user.id) : null
  if (!site) redirect('/dashboard')
  return { user, site }
}

function back(siteId: string, query: string): never {
  redirect(`/sites/${encodeURIComponent(siteId)}/domains${query}`)
}

export async function saveDomain(formData: FormData): Promise<void> {
  const { user, site } = await ownedSite(formData)
  const domain = normalizeDomain(String(formData.get('domain') || ''))
  if (!domain) back(site.id, '?error=invalid')
  if (appHosts().includes(domain)) back(site.id, '?error=reserved')

  const existing = await prisma.site.findUnique({
    where: { customDomain: domain },
    select: { id: true }
  })
  if (existing && existing.id !== site.id) back(site.id, '?error=taken')

  const token = site.domainVerifyToken ?? `foundry-verify-${crypto.randomUUID()}`
  await prisma.site.update({
    where: { id: site.id },
    data: { customDomain: domain, domainVerifyToken: token, domainVerifiedAt: null }
  })
  await logAudit({
    actorId: user.id,
    action: 'domain.request',
    targetType: 'site',
    targetId: site.id,
    metadata: { domain }
  })
  back(site.id, '?saved=1')
}

export async function verifyDomain(formData: FormData): Promise<void> {
  const { user, site } = await ownedSite(formData)
  if (!site.customDomain || !site.domainVerifyToken) back(site.id, '?error=missing')

  let records: string[][] = []
  try {
    records = await dns.resolveTxt(verificationRecordName(site.customDomain))
  } catch (error) {
    logger.warn('custom_domain_dns_failed', {
      siteId: site.id,
      domain: site.customDomain,
      error
    })
  }
  if (!txtRecordsContain(records, site.domainVerifyToken)) back(site.id, '?error=verify')

  await prisma.site.update({
    where: { id: site.id },
    data: { domainVerifiedAt: new Date() }
  })
  await logAudit({
    actorId: user.id,
    action: 'domain.verify',
    targetType: 'site',
    targetId: site.id,
    metadata: { domain: site.customDomain }
  })
  back(site.id, '?verified=1')
}

export async function removeDomain(formData: FormData): Promise<void> {
  const { user, site } = await ownedSite(formData)
  await prisma.site.update({
    where: { id: site.id },
    data: { customDomain: null, domainVerifyToken: null, domainVerifiedAt: null }
  })
  await logAudit({
    actorId: user.id,
    action: 'domain.remove',
    targetType: 'site',
    targetId: site.id
  })
  back(site.id, '?removed=1')
}
