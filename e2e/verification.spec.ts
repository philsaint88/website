import { test, expect } from '@playwright/test'

test('resend verification page shows a neutral confirmation without revealing accounts', async ({
  page
}) => {
  await page.goto('/signin')
  await page.getByRole('link', { name: 'Resend it' }).click()
  await expect(page).toHaveURL(/\/resend-verification/)

  await page.getByLabel('Email').fill('definitely-not-registered@example.com')
  await page.getByRole('button', { name: 'Resend verification link' }).click()
  await expect(page.getByText('Check your inbox')).toBeVisible()
})
