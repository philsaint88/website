// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
}))

vi.mock('@/lib/prisma', () => ({ prisma: { $queryRaw: mocks.queryRaw } }))
vi.mock('@/lib/logger', () => ({ logger: mocks.logger }))

import { GET as health } from '../../health/route'
import { GET as ready } from '../../ready/route'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('GET /api/health', () => {
  it('reports liveness', async () => {
    const res = health()
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ status: 'ok' })
  })
})

describe('GET /api/ready', () => {
  it('reports ready when the database responds', async () => {
    mocks.queryRaw.mockResolvedValue([{ '?column?': 1 }])
    const res = await ready(new Request('http://localhost/api/ready'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ready', checks: { database: 'up' } })
  })

  it('returns 503 when the database is unreachable', async () => {
    mocks.queryRaw.mockRejectedValue(new Error('connection refused'))
    const res = await ready(new Request('http://localhost/api/ready'))
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ status: 'not_ready', checks: { database: 'down' } })
  })
})
