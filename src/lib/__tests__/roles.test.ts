import { describe, it, expect } from 'vitest'
import { hasRole, isAppRole } from '../roles'

describe('hasRole', () => {
  it('grants access when the role meets or exceeds the minimum', () => {
    expect(hasRole('SUPERADMIN', 'SUPERADMIN')).toBe(true)
    expect(hasRole('SUPERADMIN', 'ADMIN')).toBe(true)
    expect(hasRole('SUPERADMIN', 'CUSTOMER')).toBe(true)
    expect(hasRole('ADMIN', 'ADMIN')).toBe(true)
    expect(hasRole('ADMIN', 'CUSTOMER')).toBe(true)
  })

  it('denies access when the role is below the minimum', () => {
    expect(hasRole('ADMIN', 'SUPERADMIN')).toBe(false)
    expect(hasRole('CUSTOMER', 'ADMIN')).toBe(false)
    expect(hasRole('CUSTOMER', 'SUPERADMIN')).toBe(false)
  })
})

describe('isAppRole', () => {
  it('accepts the three known roles', () => {
    expect(isAppRole('SUPERADMIN')).toBe(true)
    expect(isAppRole('ADMIN')).toBe(true)
    expect(isAppRole('CUSTOMER')).toBe(true)
  })

  it('rejects anything else', () => {
    expect(isAppRole('admin')).toBe(false)
    expect(isAppRole('')).toBe(false)
    expect(isAppRole(null)).toBe(false)
    expect(isAppRole(undefined)).toBe(false)
    expect(isAppRole(2)).toBe(false)
  })
})
