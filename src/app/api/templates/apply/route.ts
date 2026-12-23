import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { getCapabilities } from '@/lib/capabilities'
import { templateApplySchema } from '@/lib/validation'
import { parseTemplateData } from '@/components/builder/types'
import { logger } from '@/lib/logger'
import { requestIdFromHeaders } from '@/lib/request-id'
import { appUrl } from '@/lib/env'

export async function POST(req: Request) {
  const url = appUrl()
  const requestId = requestIdFromHeaders(req.headers)

  const user = await getCurrentUser()
  if (!user) return NextResponse.redirect(new URL('/signin', url))

  const form = await req.formData()
  const parsed = templateApplySchema.safeParse({ templateId: form.get('templateId') })
  if (!parsed.success) return NextResponse.redirect(new URL('/templates', url))

  const template = await prisma.template.findUnique({
    where: { id: parsed.data.templateId },
    include: { plans: { select: { name: true } } }
  })
  if (!template) return NextResponse.redirect(new URL('/templates', url))

  // Templates are plan-gated server-side: the form can be replayed with any id,
  // so verify both the template's plan assignment and every block it contains.
  const capabilities = await getCapabilities(user)
  const planName = capabilities.planName
  const allowed = capabilities.features

  if (template.plans.length > 0 && !template.plans.some((plan) => plan.name === planName)) {
    logger.warn('template_plan_blocked', {
      requestId,
      userId: user.id,
      templateId: template.id,
      planName
    })
    return NextResponse.redirect(new URL('/templates?error=plan', url))
  }

  const templateData = parseTemplateData(template.data)
  if (!templateData) {
    logger.error('template_data_invalid', { requestId, templateId: template.id })
    return NextResponse.redirect(new URL('/templates?error=invalid-template', url))
  }

  if (templateData.pages.some((page) => page.nodes.some((node) => !allowed.includes(node.type)))) {
    logger.warn('template_block_blocked', {
      requestId,
      userId: user.id,
      templateId: template.id,
      planName
    })
    return NextResponse.redirect(new URL('/templates?error=plan', url))
  }

  const site = await prisma.$transaction(async (tx) => {
    const created = await tx.site.create({ data: { ownerId: user.id, name: template.name } })
    for (const page of templateData.pages) {
      await tx.page.create({ data: { siteId: created.id, path: page.path, data: page.nodes } })
    }
    return created
  })
  return NextResponse.redirect(new URL(`/builder?site=${site.id}`, url))
}
