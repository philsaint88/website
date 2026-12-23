import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  AUTH_SECRET: z.string().min(16, 'AUTH_SECRET must be at least 16 characters'),
  AUTH_URL: z.string().min(1).optional(),
  NEXT_PUBLIC_SITE_URL: z.string().min(1).optional(),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  // Optional shared rate-limit store (Upstash Redis REST). Falls back to the
  // in-memory per-process limiter when unset.
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  // Optional S3-compatible object storage. Local disk when unset.
  STORAGE_DRIVER: z.enum(['local', 's3']).optional(),
  S3_ENDPOINT: z.string().min(1).optional(),
  S3_REGION: z.string().min(1).optional(),
  S3_BUCKET: z.string().min(1).optional(),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  S3_PUBLIC_URL: z.string().min(1).optional(),
  // Optional secret protecting the cron job-processing endpoint.
  JOBS_SECRET: z.string().min(16).optional(),
  // Optional worker poll interval (ms).
  WORKER_INTERVAL_MS: z.coerce.number().int().positive().optional()
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n')
  throw new Error(
    `Invalid environment configuration:\n${details}\n\n` +
      'Create a .env file from .env.example (cp .env.example .env) and set the required values ' +
      '(DATABASE_URL, AUTH_SECRET). The app refuses to boot with missing or invalid configuration.'
  )
}

export const env = parsed.data

/**
 * Canonical application URL used for absolute links (verification emails,
 * Stripe redirects, etc.). Falls back to localhost during development.
 */
export function appUrl(): string {
  return env.AUTH_URL || 'http://localhost:3000'
}
