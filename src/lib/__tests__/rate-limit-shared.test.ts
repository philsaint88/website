import { describe, it, expect, vi, afterEach } from 'vitest'
import { rateLimit, peekRateLimit } from '../rate-limit'

/**
 * Exercise the Upstash REST branch with a fake in-memory Redis.
 */
function mockUpstash(fail = false) {
  const store = new Map<string, { count: number; ttl: number }>()
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (fail) throw new Error('network down')
    const commands = JSON.parse(String(init?.body)) as string[][]
    const results = commands.map(([command, key, arg]) => {
      if (command === 'INCR') {
        const entry = store.get(key) ?? { count: 0, ttl: -1 }
        entry.count += 1
        store.set(key, entry)
        return entry.count
      }
      if (command === 'PTTL') {
        const entry = store.get(key)
        return entry ? entry.ttl : -2
      }
      if (command === 'PEXPIRE') {
        const entry = store.get(key)
        if (entry) entry.ttl = Number(arg)
        return 1
      }
      if (command === 'GET') {
        return store.get(key)?.count ?? null
      }
      return null
    })
    return {
      ok: true,
      status: 200,
      json: async () => results.map((result) => ({ result }))
    } as Response
  })
  vi.stubGlobal('fetch', fetchMock)
  return { fetchMock, store }
}

afterEach(() => {
  delete process.env.UPSTASH_REDIS_REST_URL
  delete process.env.UPSTASH_REDIS_REST_TOKEN
  vi.unstubAllGlobals()
})

describe('rateLimit with Upstash configured', () => {
  it('counts via Redis, sets the expiry on first hit and blocks over the limit', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.test'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'token'
    const { fetchMock } = mockUpstash()
    const key = `shared:${Math.random().toString(36).slice(2)}`

    expect(await rateLimit(key, 2, 60_000)).toMatchObject({ ok: true, remaining: 1 })
    expect(await rateLimit(key, 2, 60_000)).toMatchObject({ ok: true, remaining: 0 })
    const blocked = await rateLimit(key, 2, 60_000)
    expect(blocked.ok).toBe(false)
    expect(blocked.retryAfterSec).toBe(60)
    // First call issued INCR + PTTL, then PEXPIRE because no TTL existed yet.
    expect(fetchMock).toHaveBeenCalledWith(
      'https://redis.test/pipeline',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer token' })
      })
    )
  })

  it('supports peek without incrementing', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.test'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'token'
    mockUpstash()
    const key = `shared-peek:${Math.random().toString(36).slice(2)}`
    expect(await peekRateLimit(key, 1)).toBe(true)
    await rateLimit(key, 1, 60_000)
    expect(await peekRateLimit(key, 1)).toBe(false)
  })

  it('falls back to the in-memory limiter when Redis is unreachable', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.test'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'token'
    mockUpstash(true)
    const key = `shared-fallback:${Math.random().toString(36).slice(2)}`
    expect((await rateLimit(key, 1, 60_000)).ok).toBe(true)
    expect((await rateLimit(key, 1, 60_000)).ok).toBe(false)
  })
})
