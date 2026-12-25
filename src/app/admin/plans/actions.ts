'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getAdminActor } from '@/lib/admin'
import { logAudit } from '@/lib/audit'

function parsePrice(raw: FormDataEntryValue | null): number | null {
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 0 || value > 10_000_000) return null
  return value
}

function parseFeatures(raw: FormDataEntryValue | null): string[] {
  return Array.from(
    new Set(
      String(raw || '')
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean)
    )
  )
}

export async function createPlan(formData: FormData): Promise<void> {
  const actor = await getAdminActor()
  if (!actor) redirect('/dashboard')
  const name = String(formData.get('name') || '').trim()
  const priceCents = parsePrice(formData.get('priceCents'))
  const features = parseFeatures(formData.get('features'))
  if (!name || priceCents === null) redirect('/admin/plans?error=invalid')

  let createdId: string | null = null
  try {
    const created = await prisma.subscriptionPlan.create({
      data: { name, priceCents, features },
      select: { id: true }
    })
    createdId = created.id
  } catch {
    redirect('/admin/plans?error=exists')
  }

  await logAudit({
    actorId: actor.id,
    action: 'plan.create',
    targetType: 'subscription_plan',
    targetId: createdId ?? undefined,
    metadata: { name, priceCents }
  })
  revalidatePath('/admin/plans')
  revalidatePath('/dashboard')
  redirect('/admin/plans?saved=1')
}

export async function updatePlan(formData: FormData): Promise<void> {
  const actor = await getAdminActor()
  if (!actor) redirect('/dashboard')
  const id = String(formData.get('planId') || '')
  const name = String(formData.get('name') || '').trim()
  const priceCents = parsePrice(formData.get('priceCents'))
  const features = parseFeatures(formData.get('features'))
  if (!id || !name || priceCents === null) redirect('/admin/plans?error=invalid')

  const existing = await prisma.subscriptionPlan.findUnique({
    where: { id },
    select: { priceCents: true }
  })
  if (!existing) redirect('/admin/plans?error=invalid')

  const priceChanged = existing.priceCents !== priceCents
  try {
    await prisma.subscriptionPlan.update({
      where: { id },
      data: {
        name,
        priceCents,
        features,
        // A new price needs a fresh Stripe price on the next checkout.
        ...(priceChanged ? { stripePriceId: null } : {})
      }
    })
  } catch {
    redirect('/admin/plans?error=save')
  }

  await logAudit({
    actorId: actor.id,
    action: 'plan.update',
    targetType: 'subscription_plan',
    targetId: id,
    metadata: { name, priceCents, priceChanged }
  })
  revalidatePath('/admin/plans')
  revalidatePath('/dashboard')
  redirect('/admin/plans?saved=1')
}
