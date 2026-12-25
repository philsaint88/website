import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { requestIdFromHeaders } from '@/lib/request-id'
import { resendVerificationSchema } from '@/lib/validation'
import { rateLimit, clientIp } from '@/lib/rate-limit'
import { queueVerificationEmail } from '@/lib/jobs'
import { appUrl } from '@/lib/env'

export async function POST(req: Request) {
  const requestId = requestIdFromHeaders(req.headers)
  const limit = await rateLimit(`resend:${clientIp(req)}`, 5, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = resendVerificationSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
      { status: 400 }
    )
  }

  const { email } = parsed.data

  try {
    const user = await prisma.user.findUnique({ where: { email } })
    if (user && !user.emailVerified) {
      const accountLimit = await rateLimit(`resend-account:${email}`, 3, 60_000)
      if (accountLimit.ok) {
        // Only the newest link should work.
        await prisma.verificationToken.deleteMany({ where: { identifier: email } })
        const token = crypto.randomUUID()
        const expires = new Date(Date.now() + 1000 * 60 * 60)
        await prisma.verificationToken.create({ data: { identifier: email, token, expires } })
        await queueVerificationEmail(email, `${appUrl()}/verify-email?token=${token}`)
      }
    }

    // Neutral response: never reveal whether the account exists or is already
    // verified.
    return NextResponse.json({ ok: true })
  } catch (error) {
    logger.error('resend_verification_failed', { requestId, error })
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
