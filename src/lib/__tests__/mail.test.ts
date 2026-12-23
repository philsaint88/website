import { describe, it, expect } from 'vitest'
import { sendMail, sendVerificationEmail, sendPasswordResetEmail } from '../mail'

// SMTP is intentionally left unconfigured in the test env, so the transport is
// never constructed and every send helper must fail fast rather than hang.
describe('mail (unconfigured SMTP)', () => {
  it('sendMail rejects with a clear message', async () => {
    await expect(sendMail({ to: 'user@example.com', subject: 's', text: 't' })).rejects.toThrow(
      /SMTP is not configured/
    )
  })

  it('sendVerificationEmail surfaces the failure to the caller', async () => {
    await expect(
      sendVerificationEmail('user@example.com', 'http://localhost/verify')
    ).rejects.toThrow()
  })

  it('sendPasswordResetEmail surfaces the failure to the caller', async () => {
    await expect(
      sendPasswordResetEmail('user@example.com', 'http://localhost/reset')
    ).rejects.toThrow()
  })
})
