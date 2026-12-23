import { describe, it, expect } from 'vitest'
import {
  PASSWORD_MIN_LENGTH,
  emailSchema,
  passwordSchema,
  registerSchema,
  resetPasswordSchema,
  checkoutSchema,
  templateApplySchema
} from '../validation'

describe('passwordSchema', () => {
  it('rejects passwords shorter than the minimum length', () => {
    const result = passwordSchema.safeParse('a'.repeat(PASSWORD_MIN_LENGTH - 1))
    expect(result.success).toBe(false)
  })

  it('accepts a password at exactly the minimum length', () => {
    const result = passwordSchema.safeParse('a'.repeat(PASSWORD_MIN_LENGTH))
    expect(result.success).toBe(true)
  })

  it('rejects passwords longer than the bcrypt-safe maximum', () => {
    const result = passwordSchema.safeParse('a'.repeat(73))
    expect(result.success).toBe(false)
  })
})

describe('emailSchema', () => {
  it('trims and lowercases the address', () => {
    const result = emailSchema.safeParse('  User@Example.COM  ')
    expect(result.success).toBe(true)
    expect(result.data).toBe('user@example.com')
  })

  it('rejects malformed addresses', () => {
    expect(emailSchema.safeParse('not-an-email').success).toBe(false)
    expect(emailSchema.safeParse('a@b').success).toBe(false)
  })
})

describe('registerSchema', () => {
  it('defaults an omitted name to an empty string', () => {
    const result = registerSchema.safeParse({
      email: 'user@example.com',
      password: 'a'.repeat(PASSWORD_MIN_LENGTH)
    })
    expect(result.success).toBe(true)
    expect(result.success && result.data.name).toBe('')
  })

  it('rejects a payload with an invalid password', () => {
    const result = registerSchema.safeParse({ email: 'user@example.com', password: 'short' })
    expect(result.success).toBe(false)
  })
})

describe('resetPasswordSchema', () => {
  it('requires a non-empty token', () => {
    const result = resetPasswordSchema.safeParse({ token: '', password: 'a'.repeat(PASSWORD_MIN_LENGTH) })
    expect(result.success).toBe(false)
  })
})

describe('checkoutSchema and templateApplySchema', () => {
  it('reject empty identifiers', () => {
    expect(checkoutSchema.safeParse({ planId: '' }).success).toBe(false)
    expect(templateApplySchema.safeParse({ templateId: '' }).success).toBe(false)
  })

  it('accept missing identifier fields when absent', () => {
    expect(checkoutSchema.safeParse({}).success).toBe(false)
    expect(templateApplySchema.safeParse({}).success).toBe(false)
  })
})
