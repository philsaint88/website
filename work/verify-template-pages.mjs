import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
await page.goto('http://localhost:3000/signin', { waitUntil: 'networkidle' })
await page.getByLabel('Email').fill('test@example.com')
await page.getByLabel('Password').fill('password')
await page.getByRole('button', { name: 'Sign in' }).click()
await page.waitForURL(/dashboard|builder/, { timeout: 15000 }).catch(() => {})
await page.goto('http://localhost:3000/templates/cmy0pfy54000sy090tgmtkhvh', { waitUntil: 'networkidle' })
const pages = page.getByRole('navigation', { name: 'Template pages' }).getByRole('link')
const pageLinks = await pages.evaluateAll(links => links.map(link => ({ name: link.textContent?.trim(), href: link.getAttribute('href') })))
const visited = []
for (const link of pageLinks) {
  await page.goto(new URL(link.href, page.url()).toString(), { waitUntil: 'networkidle' })
  await page.screenshot({ path: `work/good-ground-${link.name.toLowerCase()}.png`, fullPage: true })
  visited.push({
    name: link.name,
    url: page.url(),
    headings: await page.locator('.public-site h1, .public-site h2').allTextContents(),
    images: await page.locator('.public-site img').evaluateAll(images => images.map(image => ({
      alt: image.alt,
      loaded: image.complete && image.naturalWidth > 0
    })))
  })
}
console.log(JSON.stringify({ pageLinks, visited, errors }, null, 2))
await browser.close()
