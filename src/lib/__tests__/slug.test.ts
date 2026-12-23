import { describe, it, expect, vi, beforeEach } from 'vitest'

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }))

vi.mock('@/lib/prisma', () => ({
  prisma: { site: { findUnique } }
}))

import { slugify, generateUniqueSiteSlug, RESERVED_SLUGS } from '@/lib/slug'

beforeEach(() => {
  findUnique.mockReset()
})

describe('slugify', () => {
  it('lowercases and replaces non-alphanumerics with a single dash', () => {
    expect(slugify('Hello, World!')).toBe('hello-world')
  })

  it('trims leading and trailing separators', () => {
    expect(slugify('  --Acme Corp--  ')).toBe('acme-corp')
  })

  it('falls back to "site" when nothing usable remains', () => {
    expect(slugify('!!!')).toBe('site')
  })

  it('caps the length at 40 characters', () => {
    expect(slugify('a'.repeat(80)).length).toBe(40)
  })

  it('reserves the app-owned top-level routes', () => {
    expect(RESERVED_SLUGS.has('dashboard')).toBe(true)
    expect(RESERVED_SLUGS.has('builder')).toBe(true)
    expect(RESERVED_SLUGS.has('acme')).toBe(false)
  })
})

describe('generateUniqueSiteSlug', () => {
  it('returns the slugified name when it is free', async () => {
    findUnique.mockResolvedValue(null)
    expect(await generateUniqueSiteSlug('My Acme Site')).toBe('my-acme-site')
  })

  it('never returns a reserved slug', async () => {
    findUnique.mockResolvedValue(null)
    const slug = await generateUniqueSiteSlug('Dashboard')
    expect(slug).not.toBe('dashboard')
    expect(slug.startsWith('dashboard-')).toBe(true)
  })

  it('appends a suffix when the slug is taken by another site', async () => {
    findUnique.mockResolvedValue({ id: 'other-site' })
    const slug = await generateUniqueSiteSlug('Acme')
    expect(slug).not.toBe('acme')
    expect(slug.startsWith('acme-')).toBe(true)
  })

  it('reuses the slug when it already belongs to the excluded site', async () => {
    findUnique.mockResolvedValue({ id: 'self' })
    expect(await generateUniqueSiteSlug('Acme', 'self')).toBe('acme')
  })
})
