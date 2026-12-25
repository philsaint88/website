import { chromium } from '@playwright/test'

const templates = [
  ['Architecture Practice', 'cmy0pfy1b000jy0903v4sqxs4'],
  ['Neighbourhood Table', 'cmy0pfy2m000my090akmtffne'],
  ['Capital Advisory', 'cmy0pfy0v000iy090zgwgj7v5']
]
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
await page.goto('http://localhost:3000/signin', { waitUntil: 'networkidle' })
await page.getByLabel('Email').fill('test@example.com')
await page.getByLabel('Password').fill('password')
await page.getByRole('button', { name: 'Sign in' }).click()
await page.waitForURL(/dashboard|builder/, { timeout: 15000 }).catch(() => {})
const results = []
for (const [name, id] of templates) {
  await page.goto(`http://localhost:3000/templates/${id}`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `work/${id}-home.png`, fullPage: true })
  results.push({
    name,
    headings: await page.locator('.public-site h1, .public-site h2').allTextContents(),
    imageCount: await page.locator('.public-site img').count()
  })
}
console.log(JSON.stringify(results, null, 2))
await browser.close()
