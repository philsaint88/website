import { describe, it, expect } from 'vitest'
import { isProtectedPath, PROTECTED_PREFIXES } from '../routes'

describe('isProtectedPath', () => {
  it('protects each prefix exactly and any nested path', () => {
    for (const prefix of PROTECTED_PREFIXES) {
      expect(isProtectedPath(prefix)).toBe(true)
      expect(isProtectedPath(`${prefix}/nested/deep`)).toBe(true)
    }
  })

  it('leaves public routes alone', () => {
    expect(isProtectedPath('/')).toBe(false)
    expect(isProtectedPath('/signin')).toBe(false)
    expect(isProtectedPath('/signup')).toBe(false)
    expect(isProtectedPath('/api/auth/register')).toBe(false)
  })

  it('does not treat a similarly-named path as protected', () => {
    expect(isProtectedPath('/dashboards')).toBe(false)
    expect(isProtectedPath('/builders')).toBe(false)
  })
})
