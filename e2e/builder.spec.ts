import { test, expect } from '@playwright/test'
import { signIn } from './helpers'

test.describe('builder', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
  })

  test('renders the palette and canvas for an authenticated user', async ({ page }) => {
    await page.goto('/builder')
    await expect(page.getByRole('heading', { name: 'Builder' })).toBeVisible()
    await expect(page.getByText('Blocks', { exact: true })).toBeVisible()
    await expect(page.getByText('Canvas', { exact: true })).toBeVisible()
    // The default plan exposes the text block in the palette.
    await expect(page.getByText('Text', { exact: true })).toBeVisible()
  })

  test('opens the live preview overlay', async ({ page }) => {
    await page.goto('/builder')
    await page.getByRole('button', { name: 'Preview' }).click()
    await expect(page.getByRole('button', { name: 'Close' })).toBeVisible()
  })
})
