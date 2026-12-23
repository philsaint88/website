import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      // Mirror the `@/*` path alias from tsconfig.json so tests can import
      // application modules the same way the app does.
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/.next/**', 'src/**/*.int.test.ts'],
    // `src/lib/env.ts` validates configuration at import time, so give tests a
    // valid (unused) baseline. Real values come from the environment in CI.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL:
        process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/website_test',
      AUTH_SECRET: process.env.AUTH_SECRET ?? 'test-auth-secret-0123456789',
      AUTH_URL: process.env.AUTH_URL ?? 'http://localhost:3000'
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      // Cover the shared libs plus the server-action and route-handler layers
      // where the security-critical logic lives.
      include: [
        'src/lib/**',
        'src/app/**/actions.ts',
        'src/app/api/**/route.ts',
        'src/components/builder/BlockView.tsx'
      ],
      exclude: ['src/**/__tests__/**', 'src/test/**'],
      thresholds: {
        lines: 70,
        statements: 70,
        functions: 60,
        branches: 60
      }
    }
  }
})
