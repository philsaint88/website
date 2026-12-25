import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', error => errors.push(error.message))
await page.goto('http://localhost:3000/signin', { waitUntil: 'networkidle' })
await page.getByLabel('Email').fill('test@example.com')
await page.getByLabel('Password').fill('password')
await page.getByRole('button', { name: 'Sign in' }).click()
await page.waitForURL(/dashboard|builder/, { timeout: 15000 }).catch(() => {})
await page.goto('http://localhost:3000/builder', { waitUntil: 'networkidle' })
await page.screenshot({ path: 'work/foundry-builder-library.png', fullPage: true })
const result = {
  url: page.url(),
  title: await page.title(),
  pageStarters: await page.getByLabel('Page starter layout').locator('option').allTextContents().catch(() => []),
  blockSearch: await page.getByPlaceholder('Find a section…').count().catch(() => 0),
  visibleSections: await page.locator('section[aria-label]').allTextContents().catch(() => []),
  errors
}
console.log(JSON.stringify(result, null, 2))
await browser.close()
