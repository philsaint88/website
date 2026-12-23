import { describe, it, expect } from 'vitest'
import { normalizePagePath } from '../pages'

describe('normalizePagePath', () => {
  it('canonicalises paths with a leading slash and lowercase', () => {
    expect(normalizePagePath('/')).toBe('/')
    expect(normalizePagePath('about')).toBe('/about')
    expect(normalizePagePath('/About/')).toBe('/about')
    expect(normalizePagePath('//About//Team//')).toBe('/about/team')
    expect(normalizePagePath('/pricing-2026')).toBe('/pricing-2026')
  })

  it('rejects unsafe or empty paths', () => {
    expect(normalizePagePath('')).toBeNull()
    expect(normalizePagePath('/bad path')).toBeNull()
    expect(normalizePagePath('/../secret')).toBeNull()
    expect(normalizePagePath('/a/b/c/d/e/f/g/h/i/j/k')).toBeNull()
    expect(normalizePagePath('/-leading')).toBeNull()
    expect(normalizePagePath('/file.html')).toBeNull()
  })
})
