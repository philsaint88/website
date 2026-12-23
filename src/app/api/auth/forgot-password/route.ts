import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { requestIdFromHeaders } from '@/lib/request-id'
import { forgotPasswordSchema } from '@/lib/validation'
import { rateLimit, clientIp } from '@/lib/rate-limit'
import { sendPasswordResetEmail } from '@/lib/mail'
import { appUrl } from '@/lib/env'

export async function POST(req: Request) {
  const requestId = requestIdFromHeaders(req.headers)
  const limit = rateLimit(`forgot:${clientIp(req)}`, 5, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = forgotPasswordSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
      { status: 400 }
    )
  }

  const { email } = parsed.data

  try {
    const user = await prisma.user.findUnique({ where: { email } })
    if (user) {
      const token = crypto.randomUUID()
      const expires = new Date(Date.now() + 1000 * 60 * 30)
      await prisma.passwordResetToken.create({ data: { userId: user.id, token, expires } })

      try {
        await sendPasswordResetEmail(email, `${appUrl()}/reset-password?token=${token}`)
      } catch (mailError) {
        logger.error('password_reset_email_failed', { requestId, email, error: mailError })
      }
    }

    // Always the same response, whether or not the account exists.
    return NextResponse.json({ ok: true })
  } catch (error) {
    logger.error('forgot_password_failed', { requestId, error })
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
