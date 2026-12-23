// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  processDueJobs: vi.fn(),
  env: { JOBS_SECRET: 'super-secret-jobs-key' } as { JOBS_SECRET?: string }
}))

vi.mock('@/lib/env', () => ({ env: mocks.env, appUrl: () => 'http://localhost:3000' }))
vi.mock('@/lib/jobs', () => ({ processDueJobs: mocks.processDueJobs }))
vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
}))

import { GET, POST } from '../route'

function request(secret?: string) {
  return new Request('http://localhost/api/jobs/process', {
    method: 'POST',
    headers: secret ? { 'x-jobs-secret': secret } : {}
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.env.JOBS_SECRET = 'super-secret-jobs-key'
  mocks.processDueJobs.mockResolvedValue({ processed: 2, failed: 0, retried: 1 })
})

describe('/api/jobs/process', () => {
  it('is disabled when no secret is configured', async () => {
    mocks.env.JOBS_SECRET = undefined
    const res = await POST(request('anything'))
    expect(res.status).toBe(503)
    expect(mocks.processDueJobs).not.toHaveBeenCalled()
  })

  it('rejects missing or wrong secrets', async () => {
    expect((await POST(request())).status).toBe(401)
    expect((await POST(request('wrong'))).status).toBe(401)
    expect(mocks.processDueJobs).not.toHaveBeenCalled()
  })

  it('processes due jobs for GET (cron) and POST with a bearer token', async () => {
    const viaHeader = await GET(request('super-secret-jobs-key'))
    expect(viaHeader.status).toBe(200)
    expect(await viaHeader.json()).toEqual({ ok: true, processed: 2, failed: 0, retried: 1 })

    const res = await POST(
      new Request('http://localhost/api/jobs/process', {
        method: 'POST',
        headers: { authorization: 'Bearer super-secret-jobs-key' }
      })
    )
    expect(res.status).toBe(200)
    expect(mocks.processDueJobs).toHaveBeenCalledTimes(2)
  })

  it('returns 500 when processing throws', async () => {
    mocks.processDueJobs.mockRejectedValue(new Error('db down'))
    const res = await POST(request('super-secret-jobs-key'))
    expect(res.status).toBe(500)
  })
})
