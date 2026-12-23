/**
 * Minimal in-memory fixed-window rate limiter.
 *
 * Intended as a first line of defence for auth endpoints. It is per-process, so
 * for multi-instance deployments this should be backed by a shared store
 * (Redis/Upstash) — tracked in the roadmap.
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

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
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

export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return req.headers.get('x-real-ip') || 'unknown'
}
