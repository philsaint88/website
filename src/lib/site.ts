/**
 * Central site metadata. Kept dependency-free so it can be imported from the
 * root layout, route handlers, `sitemap`/`robots`, and OG image generation
 * without pulling in the validated env module.
 */
export const siteConfig = {
  name: 'Foundry',
  title: 'Foundry — Design and ship beautiful sites',
  description:
    'A modern website builder with a drag-and-drop canvas, templates, subscriptions and email workflows.',
  shortDescription: 'Design and ship beautiful sites, fast.',
  locale: 'en_US',
  twitter: '@foundryapp'
} as const

/** Absolute base URL for the current deployment. */
export function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || process.env.AUTH_URL || 'http://localhost:3000'
}

/** Build an absolute URL from a site-relative path. */
export function absoluteUrl(path = '/'): string {
  return new URL(path, siteUrl()).toString()
}
