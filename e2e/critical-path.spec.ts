import { test, expect } from '@playwright/test'
import { PrismaClient } from '@prisma/client'

// Email delivery is not configured under test, so the verification link is read
// straight from the database. That means the test process needs the same
// connection string the app uses: CI supplies it through the job environment,
// locally it lives in `.env` (which Node, unlike Next.js, does not load for us).
if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile('.env')
  } catch {
    // No `.env` to read — rely entirely on the ambient environment.
  }
}

const prisma = new PrismaClient()

async function waitForVerificationToken(identifier: string): Promise<string | null> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const row = await prisma.verificationToken.findFirst({
      where: { identifier },
      orderBy: { expires: 'desc' },
      select: { token: true }
    })
    if (row) return row.token
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return null
}

// The one flow that must never break: a visitor signs up, confirms their email,
// signs in, builds a page, and publishes it to a public URL.
test.describe('critical path: register → verify → build → publish', () => {
  test.skip(!process.env.DATABASE_URL, 'DATABASE_URL is required to read the verification token')

  // The dev server compiles each route on first hit, which is slower than the
  // default per-test budget.
  test.setTimeout(120_000)

  const email = `critical-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
  const password = 'sup3r-secret-pass'
  const content = 'Published by the critical-path test'

  test.afterAll(async () => {
    // Site → Page → SiteVersion cascade from the user, so this cleans it all up.
    await prisma.user.deleteMany({ where: { email } }).catch(() => {})
    await prisma.$disconnect()
  })

  test('a new visitor can sign up, verify, build and publish a site', async ({ page }) => {
    // 1. Register through the UI.
    await page.goto('/signup')
    await page.getByLabel('Name').fill('Critical Path')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Check your inbox')).toBeVisible()

    // 2. Follow the emailed verification link (token read from the database).
    const token = await waitForVerificationToken(email)
    expect(token, 'registration should issue a verification token').toBeTruthy()
    await page.goto(`/verify-email?token=${token}`)
    await expect(page).toHaveURL(/\/signin/)

    // 3. Sign in with the now-verified account (login is blocked until verified).
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/dashboard/)

    // 4. Build: add a block and let autosave persist it (creating the site).
    await page.goto('/builder')
    await page.getByRole('button', { name: 'Add Text block' }).focus()
    await page.keyboard.press('Enter')
    await page.getByLabel('Paragraph').fill(content)
    await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 20_000 })

    // 5. Publish.
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText('Your site is live.')).toBeVisible({ timeout: 20_000 })

    const liveLink = page.getByRole('link', { name: 'View live' })
    await expect(liveLink).toBeVisible()
    const slug = (await liveLink.getAttribute('href'))?.replace(/^\//, '')
    expect(slug, 'publishing should surface a public slug').toBeTruthy()

    // 6. The published page is publicly reachable and renders the content.
    const publicPage = await page.context().newPage()
    try {
      await publicPage.goto(`/${slug}`)
      await expect(publicPage.getByText(content)).toBeVisible()
    } finally {
      await publicPage.close()
    }
  })
})
