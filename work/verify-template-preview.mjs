import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', error => errors.push(error.message))
await page.goto('http://localhost:3000/signin', { waitUntil: 'networkidle' })
await page.getByLabel('Email').fill('test@example.com')
await page.getByLabel('Password').fill('password')
await page.getByRole('button', { name: 'Sign in' }).click()
await page.waitForURL(/dashboard|builder/, { timeout: 15000 }).catch(() => {})
await page.goto('http://localhost:3000/templates/cmy0pfy54000sy090tgmtkhvh', { waitUntil: 'networkidle' })
await page.screenshot({ path: 'work/good-ground-preview-final.png', fullPage: true })
const output = {
  url: page.url(),
  pages: await page.getByRole('navigation', { name: 'Template pages' }).getByRole('link').allTextContents(),
  lightCanvas: await page.locator('.public-site').count(),
  imageLoaded: await page.locator('.public-site img').first().evaluate(image => image.complete && image.naturalWidth > 0),
  errors
}
console.log(JSON.stringify(output, null, 2))
await browser.close()
