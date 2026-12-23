import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  jobCreate: vi.fn(),
  jobFindFirst: vi.fn(),
  jobUpdateMany: vi.fn(),
  jobUpdate: vi.fn(),
  sendVerificationEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn()
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    job: {
      create: mocks.jobCreate,
      findFirst: mocks.jobFindFirst,
      updateMany: mocks.jobUpdateMany,
      update: mocks.jobUpdate
    }
  }
}))
vi.mock('@/lib/mail', () => ({
  sendVerificationEmail: mocks.sendVerificationEmail,
  sendPasswordResetEmail: mocks.sendPasswordResetEmail
}))
vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
}))

import {
  enqueueJob,
  queueVerificationEmail,
  queuePasswordResetEmail,
  processDueJobs
} from '../jobs'

function pendingJob(overrides: Record<string, unknown> = {}) {
  return {
    id: 'j1',
    type: 'email.verification',
    payload: { to: 'u@example.com', url: 'http://localhost/verify' },
    status: 'pending',
    attempts: 0,
    maxAttempts: 5,
    runAt: new Date(),
    lastError: null,
    ...overrides
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.jobCreate.mockResolvedValue({ id: 'j1' })
  mocks.jobUpdateMany.mockResolvedValue({ count: 1 })
  mocks.jobUpdate.mockResolvedValue({})
  mocks.sendVerificationEmail.mockResolvedValue(undefined)
  mocks.sendPasswordResetEmail.mockResolvedValue(undefined)
})

describe('enqueueJob', () => {
  it('creates a pending job with the given type and payload', async () => {
    const id = await enqueueJob('email.verification', { to: 'a@b.com', url: 'http://x' })
    expect(id).toBe('j1')
    expect(mocks.jobCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'email.verification',
          payload: { to: 'a@b.com', url: 'http://x' }
        })
      })
    )
  })
})

describe('email queue helpers', () => {
  it('enqueues verification and password-reset emails', async () => {
    await queueVerificationEmail('a@b.com', 'http://verify')
    await queuePasswordResetEmail('a@b.com', 'http://reset')
    expect(mocks.jobCreate).toHaveBeenCalledTimes(2)
    expect(mocks.sendVerificationEmail).not.toHaveBeenCalled()
  })

  it('falls back to direct delivery when enqueueing fails', async () => {
    mocks.jobCreate.mockRejectedValue(new Error('db down'))
    await queueVerificationEmail('a@b.com', 'http://verify')
    expect(mocks.sendVerificationEmail).toHaveBeenCalledWith('a@b.com', 'http://verify')

    await queuePasswordResetEmail('a@b.com', 'http://reset')
    expect(mocks.sendPasswordResetEmail).toHaveBeenCalledWith('a@b.com', 'http://reset')
  })

  it('never throws even when the fallback delivery also fails', async () => {
    mocks.jobCreate.mockRejectedValue(new Error('db down'))
    mocks.sendVerificationEmail.mockRejectedValue(new Error('smtp down'))
    await expect(queueVerificationEmail('a@b.com', 'http://verify')).resolves.toBeUndefined()
  })
})

describe('processDueJobs', () => {
  it('returns zero counts when there is no work', async () => {
    mocks.jobFindFirst.mockResolvedValue(null)
    expect(await processDueJobs()).toEqual({ processed: 0, failed: 0, retried: 0 })
    // First updateMany call is the stale-processing reclaim sweep.
    expect(mocks.jobUpdateMany).toHaveBeenCalledTimes(1)
  })

  it('claims and runs a verification job, then marks it done', async () => {
    mocks.jobFindFirst.mockResolvedValueOnce(pendingJob()).mockResolvedValueOnce(null)
    const result = await processDueJobs()
    expect(result).toEqual({ processed: 1, failed: 0, retried: 0 })
    expect(mocks.sendVerificationEmail).toHaveBeenCalledWith(
      'u@example.com',
      'http://localhost/verify'
    )
    expect(mocks.jobUpdate).toHaveBeenCalledWith({
      where: { id: 'j1' },
      data: { status: 'done', lastError: null }
    })
  })

  it('runs password-reset jobs through the matching handler', async () => {
    mocks.jobFindFirst
      .mockResolvedValueOnce(
        pendingJob({
          type: 'email.password-reset',
          payload: { to: 'u@example.com', url: 'http://localhost/reset' }
        })
      )
      .mockResolvedValueOnce(null)
    await processDueJobs()
    expect(mocks.sendPasswordResetEmail).toHaveBeenCalledWith(
      'u@example.com',
      'http://localhost/reset'
    )
  })

  it('schedules a retry with backoff when a handler fails', async () => {
    mocks.sendVerificationEmail.mockRejectedValue(new Error('smtp down'))
    mocks.jobFindFirst.mockResolvedValueOnce(pendingJob()).mockResolvedValueOnce(null)
    const result = await processDueJobs()
    expect(result).toEqual({ processed: 0, failed: 0, retried: 1 })
    const update = mocks.jobUpdate.mock.calls[0][0]
    expect(update.data).toMatchObject({ attempts: 1, status: 'pending', lastError: 'smtp down' })
    expect(update.data.runAt.getTime()).toBeGreaterThan(Date.now())
  })

  it('marks the job failed once attempts are exhausted', async () => {
    mocks.sendVerificationEmail.mockRejectedValue(new Error('smtp down'))
    mocks.jobFindFirst
      .mockResolvedValueOnce(pendingJob({ attempts: 4, maxAttempts: 5 }))
      .mockResolvedValueOnce(null)
    const result = await processDueJobs()
    expect(result).toEqual({ processed: 0, failed: 1, retried: 0 })
    expect(mocks.jobUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ attempts: 5, status: 'failed' })
      })
    )
  })

  it('fails unknown job types without throwing', async () => {
    mocks.jobFindFirst
      .mockResolvedValueOnce(pendingJob({ type: 'bogus.type', maxAttempts: 1 }))
      .mockResolvedValueOnce(null)
    const result = await processDueJobs()
    expect(result.failed).toBe(1)
    expect(mocks.jobUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'failed' })
      })
    )
  })

  it('skips a job that another worker claimed first', async () => {
    mocks.jobFindFirst.mockResolvedValueOnce(pendingJob()).mockResolvedValueOnce(null)
    mocks.jobUpdateMany.mockResolvedValue({ count: 0 })
    const result = await processDueJobs()
    expect(result).toEqual({ processed: 0, failed: 0, retried: 0 })
    expect(mocks.sendVerificationEmail).not.toHaveBeenCalled()
  })
})
