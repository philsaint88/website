import { test, expect } from '@playwright/test'

// The toggle is the only way to change the theme: it must flip the class on
// <html> and the choice must survive a full reload (persisted in localStorage).
test('theme toggle switches to light and persists across reloads', async ({ page }) => {
  await page.goto('/')
  const html = page.locator('html')
  await expect(html).not.toHaveClass(/light/)

  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(html).toHaveClass(/light/)

  await page.reload()
  await expect(html).toHaveClass(/light/)

  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(html).not.toHaveClass(/light/)
})
