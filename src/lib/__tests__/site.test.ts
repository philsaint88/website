import { describe, it, expect, afterEach } from 'vitest'
import { siteConfig, siteUrl, absoluteUrl } from '../site'

const originalSite = process.env.NEXT_PUBLIC_SITE_URL
const originalAuth = process.env.AUTH_URL

function restore(key: 'NEXT_PUBLIC_SITE_URL' | 'AUTH_URL', value: string | undefined) {
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

afterEach(() => {
  restore('NEXT_PUBLIC_SITE_URL', originalSite)
  restore('AUTH_URL', originalAuth)
})

describe('siteUrl', () => {
  it('prefers NEXT_PUBLIC_SITE_URL', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://foundry.example'
    process.env.AUTH_URL = 'https://auth.example'
    expect(siteUrl()).toBe('https://foundry.example')
  })

  it('falls back to AUTH_URL', () => {
    delete process.env.NEXT_PUBLIC_SITE_URL
    process.env.AUTH_URL = 'https://auth.example'
    expect(siteUrl()).toBe('https://auth.example')
  })

  it('falls back to localhost', () => {
    delete process.env.NEXT_PUBLIC_SITE_URL
    delete process.env.AUTH_URL
    expect(siteUrl()).toBe('http://localhost:3000')
  })
})

describe('absoluteUrl', () => {
  it('resolves site-relative paths against the base', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://foundry.example'
    expect(absoluteUrl('/sitemap.xml')).toBe('https://foundry.example/sitemap.xml')
    expect(absoluteUrl('/')).toBe('https://foundry.example/')
  })
})

describe('siteConfig', () => {
  it('exposes the brand defaults used across metadata', () => {
    expect(siteConfig.name).toBe('Foundry')
    expect(siteConfig.title).toContain('Foundry')
    expect(siteConfig.twitter.startsWith('@')).toBe(true)
  })
})
