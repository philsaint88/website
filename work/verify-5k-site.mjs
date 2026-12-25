import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const result = { steps: [] }
try {
  await page.goto('http://localhost:3000/signin', { waitUntil: 'networkidle' })
  await page.getByLabel('Email').fill('test@example.com')
  await page.getByLabel('Password').fill('password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/dashboard|builder/, { timeout: 20000 })
  result.steps.push('signed in')

  await page.goto('http://localhost:3000/templates', { waitUntil: 'networkidle' })
  const templateName = await page.locator('article h2').first().textContent()
  await page.getByRole('button', { name: 'Use this template' }).first().click()
  await page.waitForURL(/\/builder\?site=/, { timeout: 30000 })
  result.steps.push(`applied template: ${templateName}`)

  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await page.getByText('Your site is live.').waitFor({ timeout: 30000 })
  const liveHref = await page.getByRole('link', { name: 'View live' }).getAttribute('href')
  const livePath = liveHref.replace(/^\//, '')
  result.live = `/${livePath}`

  await page.goto(`http://localhost:3000/${livePath}`, { waitUntil: 'networkidle' })
  await page.locator('h1').first().waitFor({ timeout: 15000 })
  result.homeHeading = await page.locator('h1').first().textContent()

  const navLinks = await page.locator('nav[aria-label="Site navigation"] a').evaluateAll((els) =>
    els.map((el) => ({ text: el.textContent?.trim(), href: el.getAttribute('href') }))
  )
  result.navLinks = navLinks

  await page.locator('nav[aria-label="Site navigation"] a', { hasText: 'About' }).first().click()
  await page.waitForURL(new RegExp(`/${livePath}/about`), { timeout: 20000 })
  await page.locator('h1').first().waitFor()
  result.aboutHeading = await page.locator('h1').first().textContent()

  await page.locator('nav[aria-label="Site navigation"] a', { hasText: 'Services' }).first().click()
  await page.waitForURL(new RegExp(`/${livePath}/services`), { timeout: 20000 })
  await page.locator('h1').first().waitFor()
  result.servicesHeading = await page.locator('h1').first().textContent()

  await page.locator('nav[aria-label="Site navigation"] a', { hasText: 'Contact' }).first().click()
  await page.waitForURL(new RegExp(`/${livePath}/contact`), { timeout: 20000 })
  await page.locator('h1').first().waitFor()
  result.contactHeading = await page.locator('h1').first().textContent()

  await page.getByLabel('Your name').fill('Test Visitor')
  await page.getByLabel('Email address').fill('visitor@example.com')
  await page.getByLabel('What can we help with?').fill('Project enquiry')
  await page.getByLabel('Your message').fill('We would like to discuss a new project.')
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await page.getByText('Thanks. Your enquiry has been sent.').waitFor({ timeout: 15000 })
  result.inquiry = 'sent'
  result.steps.push('contact form submitted')
} catch (error) {
  result.failure = error instanceof Error ? error.message : String(error)
}
result.errors = errors
console.log(JSON.stringify(result, null, 2))
await browser.close()
