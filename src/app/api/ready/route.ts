import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { requestIdFromHeaders } from '@/lib/request-id'

export const dynamic = 'force-dynamic'

/** Readiness probe: dependencies (database) must be reachable. */
export async function GET(req: Request) {
  const requestId = requestIdFromHeaders(req.headers)
  try {
    await prisma.$queryRaw`SELECT 1`
    return NextResponse.json({ status: 'ready', checks: { database: 'up' } })
  } catch (error) {
    logger.error('readiness_failed', { requestId, error })
    return NextResponse.json({ status: 'not_ready', checks: { database: 'down' } }, { status: 503 })
  }
}
