import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { rateLimit } from '@/lib/rate-limit'
import { logAudit } from '@/lib/audit'

export const dynamic = 'force-dynamic'

/**
 * GDPR data export: returns everything the user owns as a JSON attachment.
 * Secrets (password hash, tokens) are never included.
 */
export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const limit = await rateLimit(`export:${user.id}`, 5, 60 * 60 * 1000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many export requests. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    )
  }

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      emailVerified: true,
      createdAt: true,
      subscription: {
        select: {
          status: true,
          currentPeriodEnd: true,
          plan: { select: { name: true, priceCents: true } }
        }
      },
      sites: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          published: true,
          publishedAt: true,
          customDomain: true,
          domainVerifiedAt: true,
          createdAt: true,
          updatedAt: true,
          pages: {
            orderBy: { path: 'asc' },
            select: { path: true, data: true, createdAt: true, updatedAt: true }
          },
          versions: {
            orderBy: { version: 'asc' },
            select: { version: true, label: true, snapshot: true, createdAt: true }
          }
        }
      },
      assets: {
        orderBy: { createdAt: 'asc' },
        select: { key: true, url: true, mimeType: true, size: true, createdAt: true }
      }
    }
  })

  if (!record) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await logAudit({
    actorId: user.id,
    action: 'account.export',
    targetType: 'user',
    targetId: user.id
  })

  const stamp = new Date().toISOString().slice(0, 10)
  return NextResponse.json(
    { exportedAt: new Date().toISOString(), user: record },
    {
      headers: {
        'Content-Disposition': `attachment; filename="foundry-export-${stamp}.json"`,
        'Cache-Control': 'no-store'
      }
    }
  )
}
