'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getAdminActor } from '@/lib/admin'
import { logAudit } from '@/lib/audit'
import { nodeTreeSchema } from '@/components/builder/types'

async function resolvePlanIds(formData: FormData): Promise<string[]> {
  const requested = formData.getAll('plans').map(String).filter(Boolean)
  if (requested.length === 0) return []
  const existing = await prisma.subscriptionPlan.findMany({
    where: { id: { in: requested } },
    select: { id: true }
  })
  return existing.map((plan) => plan.id)
}

function parseTemplateData(raw: FormDataEntryValue | null): unknown | null {
  try {
    const parsed = JSON.parse(String(raw || '[]'))
    return nodeTreeSchema.safeParse(parsed).success ? parsed : null
  } catch {
    return null
  }
}

export async function createTemplate(formData: FormData): Promise<void> {
  const actor = await getAdminActor()
  if (!actor) redirect('/dashboard')
  const name = String(formData.get('name') || '').trim()
  const category = String(formData.get('category') || '').trim()
  if (!name || !category) redirect('/admin/templates?error=invalid')
  const planIds = await resolvePlanIds(formData)

  let createdId: string | null = null
  try {
    const created = await prisma.template.create({
      data: {
        name,
        category,
        data: [],
        plans: { connect: planIds.map((id) => ({ id })) }
      },
      select: { id: true }
    })
    createdId = created.id
  } catch {
    redirect('/admin/templates?error=exists')
  }

  await logAudit({
    actorId: actor.id,
    action: 'template.create',
    targetType: 'template',
    targetId: createdId ?? undefined,
    metadata: { name, category }
  })
  revalidatePath('/admin/templates')
  revalidatePath('/templates')
  redirect('/admin/templates?saved=1')
}

export async function updateTemplate(formData: FormData): Promise<void> {
  const actor = await getAdminActor()
  if (!actor) redirect('/dashboard')
  const id = String(formData.get('templateId') || '')
  const name = String(formData.get('name') || '').trim()
  const category = String(formData.get('category') || '').trim()
  const data = parseTemplateData(formData.get('data'))
  if (!id || !name || !category || data === null) redirect('/admin/templates?error=invalid')
  const planIds = await resolvePlanIds(formData)

  const existing = await prisma.template.findUnique({ where: { id }, select: { id: true } })
  if (!existing) redirect('/admin/templates?error=invalid')
  try {
    await prisma.template.update({
      where: { id },
      data: {
        name,
        category,
        data: data as object,
        plans: { set: planIds.map((planId) => ({ id: planId })) }
      }
    })
  } catch {
    redirect('/admin/templates?error=save')
  }

  await logAudit({
    actorId: actor.id,
    action: 'template.update',
    targetType: 'template',
    targetId: id,
    metadata: { name, category, plans: planIds.length }
  })
  revalidatePath('/admin/templates')
  revalidatePath('/templates')
  redirect('/admin/templates?saved=1')
}

export async function deleteTemplate(formData: FormData): Promise<void> {
  const actor = await getAdminActor()
  if (!actor) redirect('/dashboard')
  const id = String(formData.get('templateId') || '')
  if (!id) redirect('/admin/templates?error=invalid')
  const result = await prisma.template.deleteMany({ where: { id } })
  if (result.count > 0) {
    await logAudit({
      actorId: actor.id,
      action: 'template.delete',
      targetType: 'template',
      targetId: id
    })
  }
  revalidatePath('/admin/templates')
  revalidatePath('/templates')
  redirect('/admin/templates?saved=1')
}
