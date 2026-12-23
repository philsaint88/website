import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { templateApplySchema } from '@/lib/validation'
import { nodeTreeSchema } from '@/components/builder/types'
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

  const template = await prisma.template.findUnique({ where: { id: parsed.data.templateId } })
  if (!template) return NextResponse.redirect(new URL('/templates', url))

  const nodes = nodeTreeSchema.safeParse(template.data)
  if (!nodes.success) {
    logger.error('template_data_invalid', { requestId, templateId: template.id })
    return NextResponse.redirect(new URL('/templates?error=invalid-template', url))
  }

  const site = await prisma.site.create({ data: { ownerId: user.id, name: template.name } })
  await prisma.page.create({ data: { siteId: site.id, path: '/', data: nodes.data } })
  return NextResponse.redirect(new URL(`/builder?site=${site.id}`, url))
}
