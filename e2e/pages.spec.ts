import { test, expect } from '@playwright/test'
import { signIn } from './helpers'

test.describe('multi-page sites', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
  })

  test('adds a page, publishes it and serves it at /<slug>/<page>', async ({ page }) => {
    await page.goto('/builder')

    // Create a second page from the Pages panel.
    await page.getByLabel('New page path').fill('/about')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page).toHaveURL(/page=%2Fabout/)
    await expect(page.getByRole('button', { name: '/about', exact: true })).toHaveAttribute(
      'aria-current',
      'page'
    )

    // Add content to the new page and wait for autosave.
    await page.getByRole('button', { name: 'Add Text block' }).focus()
    await page.keyboard.press('Enter')
    const content = `About page ${Date.now()}`
    await page.getByLabel('Paragraph').fill(content)
    await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 20_000 })

    // Publish and open the live sub-page.
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText('Your site is live.')).toBeVisible({ timeout: 20_000 })
    const liveLink = page.getByRole('link', { name: 'View live' })
    const slug = (await liveLink.getAttribute('href'))?.replace(/^\//, '')
    expect(slug).toBeTruthy()

    const publicPage = await page.context().newPage()
    try {
      await publicPage.goto(`/${slug}/about`)
      await expect(publicPage.getByText(content)).toBeVisible()
    } finally {
      await publicPage.close()
    }
  })
})
