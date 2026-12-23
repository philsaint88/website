import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Integration tests exercise route handlers against a real PostgreSQL database.
// Point `TEST_DATABASE_URL` at a disposable database (a CI service container, or
// a scratch branch). When it is absent the suites self-skip; the placeholder
// below only satisfies config validation so the modules can be imported.
const testDatabaseUrl = process.env.TEST_DATABASE_URL

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    environment: 'node',
    include: ['src/test/integration/**/*.int.test.ts'],
    // Integration tests share one database, so run them serially.
    fileParallelism: false,
    // Network round-trips to the database (plus bcrypt hashing) are slow.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl ?? 'postgresql://localhost:5432/skip',
      AUTH_SECRET: process.env.AUTH_SECRET ?? 'test-auth-secret-0123456789',
      AUTH_URL: process.env.AUTH_URL ?? 'http://localhost:3000',
      STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY ?? 'sk_test_dummy',
      STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET ?? 'whsec_test_secret'
    }
  }
})
