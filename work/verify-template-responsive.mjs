import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', error => errors.push(error.message))
await page.goto('http://localhost:3000/signin', { waitUntil: 'networkidle' })
await page.getByLabel('Email').fill('test@example.com')
await page.getByLabel('Password').fill('password')
await page.getByRole('button', { name: 'Sign in' }).click()
await page.waitForURL(/dashboard|builder/, { timeout: 15000 }).catch(() => {})
await page.goto('http://localhost:3000/templates/cmy0pfy54000sy090tgmtkhvh', { waitUntil: 'networkidle' })
await page.screenshot({ path: 'work/good-ground-mobile.png', fullPage: true })
const metrics = await page.locator('.public-site').evaluate(el => ({
  width: el.scrollWidth,
  viewport: window.innerWidth,
  navScrollWidth: el.querySelector('nav')?.scrollWidth ?? 0,
  navClientWidth: el.querySelector('nav')?.clientWidth ?? 0,
  imageCount: el.querySelectorAll('img').length
}))
console.log(JSON.stringify({ url: page.url(), metrics, errors }, null, 2))
await browser.close()
