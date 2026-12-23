import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Public, unauthenticated screens that must stay WCAG 2.2 AA clean.
const publicPages = [
  { name: 'home', path: '/' },
  { name: 'sign in', path: '/signin' },
  { name: 'sign up', path: '/signup' }
]

// Dark is the default; light is applied by the inline script from this key
// before paint, so seeding it exercises the real path without a click.
const THEME_STORAGE_KEY = 'foundry-theme'
const themes = ['dark', 'light'] as const

for (const theme of themes) {
  for (const { name, path } of publicPages) {
    test(`no serious or critical a11y violations on ${name} (${path}) — ${theme} theme`, async ({
      page
    }) => {
      await page.addInitScript(
        (seed: { key: string; value: string }) => {
          window.localStorage.setItem(seed.key, seed.value)
        },
        { key: THEME_STORAGE_KEY, value: theme }
      )
      await page.goto(path)

      const html = page.locator('html')
      if (theme === 'light') await expect(html).toHaveClass(/light/)
      else await expect(html).not.toHaveClass(/light/)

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
}
