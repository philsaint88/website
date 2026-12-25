import fs from 'node:fs'
import { chromium } from '@playwright/test'
import { PrismaClient } from '@prisma/client'
const envLine = fs.readFileSync('.env', 'utf8').split(/\r?\n/).find(line => line.startsWith('DATABASE_URL='))
if (envLine) process.env.DATABASE_URL = envLine.slice('DATABASE_URL='.length).replace(/^['"]|['"]$/g, '')
const prisma = new PrismaClient()
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1 })
const errors = []
let siteId = null
page.on('pageerror', error => errors.push(error.message))
try {
  await page.goto('http://localhost:3000/signin', { waitUntil: 'networkidle' })
  await page.getByLabel('Email').fill('test@example.com')
  await page.getByLabel('Password').fill('password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/dashboard|builder/, { timeout: 15000 }).catch(() => {})
  await page.goto('http://localhost:3000/builder', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await page.waitForURL(/builder\?site=.*page=%2Fabout/, { timeout: 20000 })
  siteId = new URL(page.url()).searchParams.get('site')
  const pageButtonCount = await page.getByRole('button', { name: '/about', exact: true }).count()
  const blockCount = await page.locator('[aria-label^="Select "][aria-label$=" block"]').count()
  await page.screenshot({ path: 'work/foundry-about-starter.png', fullPage: true })
  console.log(JSON.stringify({ url: page.url(), pageButtonCount, blockCount, errors }, null, 2))
} finally {
  const owner = await prisma.user.findUnique({ where: { email: 'test@example.com' }, select: { id: true } })
  const removed = siteId && owner
    ? await prisma.site.deleteMany({ where: { id: siteId, ownerId: owner.id, name: 'My Site' } })
    : { count: 0 }
  console.log(JSON.stringify({ temporarySiteRemoved: removed.count }))
  await browser.close()
  await prisma.$disconnect()
}
