import { PrismaClient } from '@prisma/client'
import { chromium } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const prisma = new PrismaClient()
const user = await prisma.user.findUniqueOrThrow({ where: { email: 'test@example.com' }, select: { id: true } })
const slug = `inquiry-check-${randomUUID().slice(0, 8)}`
const nodes = [
  { id: 'nav', type: 'navbar', props: { content: 'Inquiry check', items: ['Contact | /contact'] } },
  { id: 'contact', type: 'contact', props: { content: 'Start a conversation', entries: [] } }
]
const site = await prisma.site.create({
  data: {
    ownerId: user.id,
    name: 'Temporary enquiry verification',
    slug,
    published: true,
    publishedAt: new Date(),
    pages: { create: { path: '/', data: nodes } },
    versions: { create: { version: 1, snapshot: { pages: [{ path: '/', nodes }] } } }
  }
})

let browser
try {
  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('http://localhost:3000/signin', { waitUntil: 'networkidle' })
  await page.getByLabel('Email').fill('test@example.com')
  await page.getByLabel('Password').fill('password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/dashboard|builder/, { timeout: 15000 })
  await page.goto(`http://localhost:3000/${slug}`, { waitUntil: 'networkidle' })
  await page.getByLabel('Your name').fill('Jamie Visitor')
  await page.getByLabel('Email address').fill('jamie@example.com')
  await page.getByLabel('What can we help with?').fill('Website enquiry')
  await page.getByLabel('Your message').fill('Please contact me about a project.')
  await page.getByRole('button', { name: 'Send enquiry' }).click()
  await page.getByText('Thanks. Your enquiry has been sent.').waitFor({ timeout: 10000 })
  await page.goto(`http://localhost:3000/sites/${site.id}/inquiries`, { waitUntil: 'networkidle' })
  await page.getByText('Jamie Visitor').waitFor({ timeout: 10000 })
  await page.getByRole('button', { name: 'Mark read' }).click()
  await page.getByText('0 unread · 1 recent').waitFor({ timeout: 10000 })
  const saved = await prisma.siteInquiry.findFirst({ where: { siteId: site.id, email: 'jamie@example.com' } })
  console.log(JSON.stringify({ submitted: Boolean(saved), successShown: true, inboxVisible: true, markedRead: Boolean(saved?.readAt), errors }, null, 2))
} finally {
  if (browser) await browser.close()
  await prisma.site.delete({ where: { id: site.id } })
  await prisma.$disconnect()
}
