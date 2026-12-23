import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { sendVerificationEmail, sendPasswordResetEmail } from '@/lib/mail'

/**
 * Durable, database-backed job queue.
 *
 * Email delivery (and any future slow work) is enqueued as a `Job` row instead
 * of running inside the request. A worker (`scripts/worker.ts`) or the cron
 * endpoint (`POST /api/jobs/process`) claims due jobs atomically, retries with
 * exponential backoff and marks them done/failed.
 */

export type JobType = 'email.verification' | 'email.password-reset'

export type JobPayloads = {
  'email.verification': { to: string; url: string }
  'email.password-reset': { to: string; url: string }
}

const HANDLERS: { [K in JobType]: (payload: JobPayloads[K]) => Promise<void> } = {
  'email.verification': ({ to, url }) => sendVerificationEmail(to, url),
  'email.password-reset': ({ to, url }) => sendPasswordResetEmail(to, url)
}

/** Jobs stuck in `processing` longer than this are presumed crashed and reclaimed. */
const STALE_PROCESSING_MS = 5 * 60 * 1000
const BASE_BACKOFF_MS = 30_000
const MAX_BACKOFF_MS = 60 * 60 * 1000

export async function enqueueJob<K extends JobType>(
  type: K,
  payload: JobPayloads[K],
  options?: { runAt?: Date; maxAttempts?: number }
): Promise<string> {
  const job = await prisma.job.create({
    data: {
      type,
      payload: payload as object,
      runAt: options?.runAt ?? new Date(),
      maxAttempts: options?.maxAttempts ?? 5
    },
    select: { id: true }
  })
  return job.id
}

export async function queueVerificationEmail(to: string, url: string): Promise<void> {
  try {
    await enqueueJob('email.verification', { to, url })
  } catch (error) {
    logger.error('enqueue_email_failed', { type: 'email.verification', to, error })
    // Best effort fallback so a queue outage never blocks signup.
    await sendVerificationEmail(to, url).catch((fallbackError) =>
      logger.error('verification_email_fallback_failed', { to, error: fallbackError })
    )
  }
}

export async function queuePasswordResetEmail(to: string, url: string): Promise<void> {
  try {
    await enqueueJob('email.password-reset', { to, url })
  } catch (error) {
    logger.error('enqueue_email_failed', { type: 'email.password-reset', to, error })
    await sendPasswordResetEmail(to, url).catch((fallbackError) =>
      logger.error('password_reset_email_fallback_failed', { to, error: fallbackError })
    )
  }
}

export type ProcessResult = { processed: number; failed: number; retried: number }

/**
 * Claim and execute due jobs, up to `limit` per call. Safe to run concurrently:
 * each job is claimed with a conditional update so only one runner owns it.
 */
export async function processDueJobs(limit = 20): Promise<ProcessResult> {
  const now = new Date()
  await prisma.job
    .updateMany({
      where: {
        status: 'processing',
        updatedAt: { lt: new Date(now.getTime() - STALE_PROCESSING_MS) }
      },
      data: { status: 'pending' }
    })
    .catch((error) => logger.warn('job_reclaim_failed', { error }))

  const result: ProcessResult = { processed: 0, failed: 0, retried: 0 }

  for (let i = 0; i < limit; i += 1) {
    const job = await prisma.job.findFirst({
      where: { status: 'pending', runAt: { lte: new Date() } },
      orderBy: { runAt: 'asc' }
    })
    if (!job) break

    const claim = await prisma.job.updateMany({
      where: { id: job.id, status: 'pending' },
      data: { status: 'processing' }
    })
    if (claim.count === 0) continue

    try {
      const handler = HANDLERS[job.type as JobType] as
        ((payload: unknown) => Promise<void>) | undefined
      if (!handler) throw new Error(`Unknown job type: ${job.type}`)
      await handler(job.payload)
      await prisma.job.update({ where: { id: job.id }, data: { status: 'done', lastError: null } })
      result.processed += 1
    } catch (error) {
      const attempts = job.attempts + 1
      const exhausted = attempts >= job.maxAttempts
      const backoff = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** (attempts - 1))
      const message = error instanceof Error ? error.message : String(error)
      await prisma.job.update({
        where: { id: job.id },
        data: {
          attempts,
          status: exhausted ? 'failed' : 'pending',
          runAt: exhausted ? job.runAt : new Date(Date.now() + backoff),
          lastError: message.slice(0, 1000)
        }
      })
      if (exhausted) result.failed += 1
      else result.retried += 1
      logger.error('job_failed', {
        jobId: job.id,
        type: job.type,
        attempts,
        exhausted,
        error
      })
    }
  }

  return result
}
