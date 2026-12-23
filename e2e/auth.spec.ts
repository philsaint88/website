import { test, expect } from '@playwright/test'
import { credentials, signIn } from './helpers'

test('an unauthenticated visitor is redirected from a protected route', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/signin/)
})

test('the marketing home page renders', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('a seeded user can sign in and reach the dashboard', async ({ page }) => {
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByText(credentials.email)).toBeVisible()
})

test('a wrong password stays on the sign-in page', async ({ page }) => {
  await page.goto('/signin')
  await page.getByLabel('Email').fill(credentials.email)
  await page.getByLabel('Password').fill('definitely-not-the-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/signin/)
})
