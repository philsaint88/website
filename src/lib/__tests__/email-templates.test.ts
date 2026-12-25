import { describe, it, expect } from 'vitest'
import { escapeHtml, verificationEmail, passwordResetEmail } from '../email-templates'

describe('escapeHtml', () => {
  it('escapes HTML metacharacters', () => {
    expect(escapeHtml(`<script>"x"&'y'</script>`)).toBe(
      '&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;'
    )
  })
})

describe('transactional email templates', () => {
  it('builds a verification email with text and HTML alternatives', () => {
    const url = 'https://app.example.com/verify-email?token=abc123'
    const content = verificationEmail(url)
    expect(content.subject).toBe('Verify your email')
    expect(content.text).toContain(url)
    expect(content.html).toContain(`href="${url.replace(/&/g, '&amp;')}"`)
    expect(content.html).toContain('Verify email')
    expect(content.text).toMatch(/1 hour/)
  })

  it('builds a password reset email', () => {
    const url = 'https://app.example.com/reset-password?token=xyz'
    const content = passwordResetEmail(url)
    expect(content.subject).toBe('Reset your password')
    expect(content.text).toContain(url)
    expect(content.html).toContain('Reset password')
    expect(content.text).toMatch(/30 minutes/)
  })

  it('escapes URLs interpolated into the HTML body', () => {
    const content = verificationEmail('https://x.test/verify?q="><script>')
    expect(content.html).not.toContain('<script>')
    expect(content.html).toContain('&quot;&gt;&lt;script&gt;')
  })
})
