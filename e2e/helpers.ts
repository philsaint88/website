import { type Page, expect } from '@playwright/test'

/** Credentials created by `prisma/seed.ts` (email verification already done). */
export const credentials = {
  email: process.env.E2E_EMAIL ?? 'test@example.com',
  password: process.env.E2E_PASSWORD ?? 'password'
}

/** Sign in through the UI and wait for the dashboard to render. */
export async function signIn(page: Page): Promise<void> {
  await page.goto('/signin')
  await page.getByLabel('Email').fill(credentials.email)
  await page.getByLabel('Password').fill(credentials.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/dashboard/)
}
