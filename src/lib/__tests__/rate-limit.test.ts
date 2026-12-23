import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { rateLimit, peekRateLimit, clientIp } from '../rate-limit'

describe('rateLimit', () => {
  let key: string

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    // Unique key per test so the module-level bucket store cannot leak state.
    key = `test:${Math.random().toString(36).slice(2)}`
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('allows requests up to the limit', async () => {
    expect(await rateLimit(key, 3, 60_000)).toMatchObject({ ok: true, remaining: 2 })
    expect(await rateLimit(key, 3, 60_000)).toMatchObject({ ok: true, remaining: 1 })
    expect(await rateLimit(key, 3, 60_000)).toMatchObject({ ok: true, remaining: 0 })
  })

  it('blocks requests once the limit is exceeded and reports a retry delay', async () => {
    for (let i = 0; i < 3; i += 1) await rateLimit(key, 3, 60_000)
    const blocked = await rateLimit(key, 3, 60_000)
    expect(blocked.ok).toBe(false)
    expect(blocked.remaining).toBe(0)
    expect(blocked.retryAfterSec).toBe(60)
  })

  it('keeps buckets isolated per key', async () => {
    await rateLimit(key, 1, 60_000)
    expect((await rateLimit(key, 1, 60_000)).ok).toBe(false)
    expect((await rateLimit(`${key}:other`, 1, 60_000)).ok).toBe(true)
  })

  it('resets the window once it expires', async () => {
    await rateLimit(key, 1, 60_000)
    expect((await rateLimit(key, 1, 60_000)).ok).toBe(false)
    vi.setSystemTime(new Date('2026-01-01T00:01:01Z'))
    expect((await rateLimit(key, 1, 60_000)).ok).toBe(true)
  })
})

describe('peekRateLimit', () => {
  let key: string

  beforeEach(() => {
    key = `peek:${Math.random().toString(36).slice(2)}`
  })

  it('reports allowance without consuming a slot', async () => {
    expect(await peekRateLimit(key, 1)).toBe(true)
    expect(await peekRateLimit(key, 1)).toBe(true)
    await rateLimit(key, 1, 60_000)
    expect(await peekRateLimit(key, 1)).toBe(false)
  })
})

describe('clientIp', () => {
  it('uses the first entry of x-forwarded-for', () => {
    const req = new Request('http://localhost', {
      headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }
    })
    expect(clientIp(req)).toBe('203.0.113.7')
  })

  it('prefers the Vercel forwarded header when present', () => {
    const req = new Request('http://localhost', {
      headers: {
        'x-vercel-forwarded-for': '198.51.100.9',
        'x-forwarded-for': '203.0.113.7'
      }
    })
    expect(clientIp(req)).toBe('198.51.100.9')
  })

  it('falls back to x-real-ip', () => {
    const req = new Request('http://localhost', { headers: { 'x-real-ip': '198.51.100.4' } })
    expect(clientIp(req)).toBe('198.51.100.4')
  })

  it('returns "unknown" when no forwarding headers are present', () => {
    expect(clientIp(new Request('http://localhost'))).toBe('unknown')
  })
})
