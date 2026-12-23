import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { logAudit } from '@/lib/audit'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { passwordSchema, PASSWORD_HASH_ROUNDS } from '@/lib/validation'
import { RequestResetForm } from './RequestResetForm'

export const metadata: Metadata = {
  title: 'Reset password',
  robots: { index: false, follow: false }
}

async function updatePassword(token: string, password: string) {
  const prt = await prisma.passwordResetToken.findUnique({ where: { token } })
  if (!prt) return false
  if (prt.expires < new Date()) return false
  const hash = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS)
  await prisma.$transaction([
    // Bumping tokenVersion invalidates every existing JWT for this account.
    prisma.user.update({
      where: { id: prt.userId },
      data: { passwordHash: hash, tokenVersion: { increment: 1 } }
    }),
    // Invalidate every outstanding reset link for this account, not just the
    // one that was used.
    prisma.passwordResetToken.deleteMany({ where: { userId: prt.userId } })
  ])
  return true
}

export default async function ResetPasswordPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string; error?: string }>
}) {
  const { token, error } = await searchParams

  async function reset(formData: FormData) {
    'use server'
    if (!token) redirect('/reset-password?error=invalid')
    const parsed = passwordSchema.safeParse(String(formData.get('password') || ''))
    if (!parsed.success) {
      redirect(`/reset-password?token=${encodeURIComponent(token)}&error=password`)
    }
    let ok = false
    try {
      ok = await updatePassword(token, parsed.data)
    } catch (error) {
      logger.error('reset_password_failed', { error: String(error) })
      ok = false
    }
    if (ok) await logAudit({ action: 'auth.password_reset' })
    redirect(ok ? '/signin' : '/reset-password?error=invalid')
  }

  const backToSignIn = (
    <>
      Remembered it?{' '}
      <Link href="/signin" className="font-medium text-indigo-300 transition hover:text-indigo-200">
        Back to sign in
      </Link>
    </>
  )

  if (!token) {
    return (
      <AuthShell
        title="Reset your password"
        subtitle="Enter your email and we'll send you a secure reset link."
        footer={backToSignIn}
      >
        <RequestResetForm />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Set a strong password to keep your account secure."
      footer={backToSignIn}
    >
      <form action={reset} className="space-y-4">
        {error && (
          <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
            {error === 'password'
              ? 'Password must be between 8 and 72 characters.'
              : 'This reset link is invalid or has expired. Request a new one.'}
          </p>
        )}
        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-sm text-slate-300">
            New password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            className="field"
          />
          <p className="text-xs text-slate-500">Use 8–72 characters. A passphrase works well.</p>
        </div>
        <Button type="submit" className="w-full">
          Update password
        </Button>
      </form>
    </AuthShell>
  )
}
