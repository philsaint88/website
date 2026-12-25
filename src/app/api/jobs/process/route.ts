import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { env } from '@/lib/env'
import { processDueJobs } from '@/lib/jobs'
import { logger } from '@/lib/logger'
import { requestIdFromHeaders } from '@/lib/request-id'

export const dynamic = 'force-dynamic'

function authorized(req: Request): boolean {
  if (!env.JOBS_SECRET) return false
  const provided = req.headers.get('x-jobs-secret') || req.headers.get('authorization') || ''
  const token = provided.replace(/^Bearer\s+/i, '')
  const expected = env.JOBS_SECRET
  if (token.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected))
}

async function run(req: Request) {
  const requestId = requestIdFromHeaders(req.headers)
  if (!env.JOBS_SECRET) {
    return NextResponse.json({ error: 'Job endpoint disabled' }, { status: 503 })
  }
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const result = await processDueJobs()
    logger.info('jobs_processed', { requestId, ...result })
    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    logger.error('jobs_process_failed', { requestId, error })
    return NextResponse.json({ error: 'Could not process jobs' }, { status: 500 })
  }
}

export function GET(req: Request) {
  return run(req)
}

export function POST(req: Request) {
  return run(req)
}
