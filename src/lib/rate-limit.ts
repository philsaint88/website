import { logger } from '@/lib/logger'

/**
 * Rate limiter with two backends:
 *
 * - In-memory fixed window (default, per-process) — fine for local dev and
 *   single-instance deployments.
 * - Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`)
 *   — shared across instances for production. Fails open to the in-memory
 *   backend if the backend is unreachable so an outage cannot lock everyone out.
 */

type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()

// Bound memory usage: sweep expired buckets once the map grows past this size.
const SWEEP_THRESHOLD = 10_000

export type RateLimitResult = {
  ok: boolean
  remaining: number
  retryAfterSec: number
}

function sweep(now: number) {
  if (buckets.size < SWEEP_THRESHOLD) return
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

function memoryPeek(key: string, limit: number): boolean {
  const now = Date.now()
  sweep(now)
  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) return true
  return bucket.count < limit
}

function memoryRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  sweep(now)

  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 }
  }

  if (bucket.count >= limit) {
    return { ok: false, remaining: 0, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) }
  }

  bucket.count += 1
  return { ok: true, remaining: limit - bucket.count, retryAfterSec: 0 }
}

type UpstashConfig = { url: string; token: string }

function upstashConfig(): UpstashConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  return { url: url.replace(/\/$/, ''), token }
}

async function upstashPipeline(config: UpstashConfig, commands: string[][]): Promise<unknown[]> {
  const res = await fetch(`${config.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(commands),
    cache: 'no-store'
  })
  if (!res.ok) throw new Error(`Upstash responded ${res.status}`)
  const data = (await res.json()) as { result?: unknown }[]
  return data.map((entry) => entry.result)
}

/**
 * Check whether `key` is still under `limit` without consuming a slot. Use it
 * for flows that should only count failures (e.g. failed sign-in attempts).
 */
export async function peekRateLimit(key: string, limit: number): Promise<boolean> {
  const config = upstashConfig()
  if (!config) return memoryPeek(key, limit)
  try {
    const [count] = await upstashPipeline(config, [['GET', `rl:${key}`]])
    return Number(count ?? 0) < limit
  } catch (error) {
    logger.warn('rate_limit_backend_peek_failed', { error })
    return memoryPeek(key, limit)
  }
}

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const config = upstashConfig()
  if (!config) return memoryRateLimit(key, limit, windowMs)
  try {
    const redisKey = `rl:${key}`
    const [countRaw, ttlRaw] = await upstashPipeline(config, [
      ['INCR', redisKey],
      ['PTTL', redisKey]
    ])
    const count = Number(countRaw)
    let ttl = Number(ttlRaw)
    if (ttl < 0) {
      await upstashPipeline(config, [['PEXPIRE', redisKey, String(windowMs)]])
      ttl = windowMs
    }
    const retryAfterSec = Math.max(1, Math.ceil(ttl / 1000))
    if (count > limit) return { ok: false, remaining: 0, retryAfterSec }
    return { ok: true, remaining: Math.max(0, limit - count), retryAfterSec: 0 }
  } catch (error) {
    logger.warn('rate_limit_backend_failed', { error })
    return memoryRateLimit(key, limit, windowMs)
  }
}

type HeadersLike = { get(name: string): string | null }

export function clientIpFromHeaders(headers: HeadersLike): string {
  // Deployment platforms that set a trusted header overwrite it themselves;
  // otherwise fall back to the standard proxy headers (first hop).
  const forwarded =
    headers.get('x-vercel-forwarded-for') ||
    headers.get('x-forwarded-for') ||
    headers.get('x-real-ip')
  if (forwarded) return forwarded.split(',')[0].trim()
  return 'unknown'
}

export function clientIp(req: Request): string {
  return clientIpFromHeaders(req.headers)
}
