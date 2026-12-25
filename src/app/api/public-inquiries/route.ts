import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const inquirySchema = z.object({
  siteSlug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  subject: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().min(1).max(5000),
  website: z.string().max(300).optional().default('')
})

const attempts = new Map<string, number[]>()
const WINDOW_MS = 15 * 60 * 1000
const MAX_ATTEMPTS = 5

function isRateLimited(key: string, now: number): boolean {
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < WINDOW_MS)
  if (recent.length >= MAX_ATTEMPTS) {
    attempts.set(key, recent)
    return true
  }
  recent.push(now)
  attempts.set(key, recent)
  if (attempts.size > 5000) {
    for (const [entry, times] of attempts) {
      if (!times.some((time) => now - time < WINDOW_MS)) attempts.delete(entry)
    }
  }
  return false
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > 20_000) {
    return NextResponse.json({ error: 'This message is too large.' }, { status: 413 })
  }
  let input: unknown
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const parsed = inquirySchema.safeParse(input)
  if (!parsed.success)
    return NextResponse.json({ error: 'Check the form fields.' }, { status: 400 })
  const data = parsed.data

  // Quietly accept bot submissions without storing them.
  if (data.website) return NextResponse.json({ ok: true }, { status: 201 })

  const site = await prisma.site.findFirst({
    where: { slug: data.siteSlug, published: true, deletedAt: null },
    select: { id: true }
  })
  if (!site)
    return NextResponse.json({ error: 'This site cannot receive enquiries.' }, { status: 404 })

  const forwardedFor = (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  ).slice(0, 80)
  const now = Date.now()
  if (
    isRateLimited(`${site.id}:ip:${forwardedFor}`, now) ||
    isRateLimited(`${site.id}:email:${data.email.toLowerCase()}`, now)
  ) {
    return NextResponse.json(
      { error: 'Please wait a little before sending another enquiry.' },
      { status: 429 }
    )
  }

  await prisma.siteInquiry.create({
    data: {
      siteId: site.id,
      name: data.name,
      email: data.email.toLowerCase(),
      subject: data.subject || null,
      message: data.message
    }
  })

  return NextResponse.json({ ok: true }, { status: 201 })
}
