import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { recordMetric } from '@/lib/metrics'
import { requestIdFromHeaders } from '@/lib/request-id'
import { registerSchema } from '@/lib/validation'
import { rateLimit, clientIp } from '@/lib/rate-limit'
import { sendVerificationEmail } from '@/lib/mail'
import { appUrl } from '@/lib/env'

export async function POST(req: Request) {
  const requestId = requestIdFromHeaders(req.headers)
  const limit = rateLimit(`register:${clientIp(req)}`, 10, 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = registerSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
      { status: 400 }
    )
  }

  const { email, password, name } = parsed.data

  try {
    const existing = await prisma.user.findUnique({ where: { email } })
    if (!existing) {
      const passwordHash = await bcrypt.hash(password, 10)
      const user = await prisma.user.create({
        data: { email, name, passwordHash, role: 'CUSTOMER' }
      })
      const token = crypto.randomUUID()
      const expires = new Date(Date.now() + 1000 * 60 * 60)
      await prisma.verificationToken.create({ data: { identifier: email, token, expires } })

      recordMetric('signup', 'success', { requestId, userId: user.id })

      try {
        await sendVerificationEmail(email, `${appUrl()}/verify-email?token=${token}`)
      } catch (mailError) {
        // Best-effort delivery: a broken SMTP config must not fail registration.
        logger.error('verification_email_failed', { requestId, email, error: mailError })
      }
    }

    // Neutral response: never reveal whether the address was already registered.
    return NextResponse.json({ ok: true })
  } catch (error) {
    recordMetric('signup', 'failure', { requestId })
    logger.error('register_failed', { requestId, error })
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
