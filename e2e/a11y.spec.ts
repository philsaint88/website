import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Public, unauthenticated screens that must stay WCAG 2.2 AA clean.
const publicPages = [
  { name: 'home', path: '/' },
  { name: 'sign in', path: '/signin' },
  { name: 'sign up', path: '/signup' }
]

for (const { name, path } of publicPages) {
  test(`no serious or critical a11y violations on ${name} (${path})`, async ({ page }) => {
    await page.goto(path)
    const results = await new AxeBuilder({ page }).analyze()
    const blocking = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    )
    const summary = blocking
      .map((v) => `${v.id} [${v.impact}] -> ${v.nodes.map((n) => n.target.join(' ')).join('; ')}`)
      .join('\n')
    expect(blocking, summary).toEqual([])
  })
}
