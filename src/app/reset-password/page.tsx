import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { RequestResetForm } from './RequestResetForm'

export const metadata: Metadata = {
  title: 'Reset password',
  robots: { index: false, follow: false }
}

async function updatePassword(token: string, password: string) {
  const prt = await prisma.passwordResetToken.findUnique({ where: { token } })
  if (!prt) return false
  if (prt.expires < new Date()) return false
  const hash = await bcrypt.hash(password, 10)
  await prisma.user.update({ where: { id: prt.userId }, data: { passwordHash: hash } })
  await prisma.passwordResetToken.delete({ where: { token } })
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
    const password = String(formData.get('password') || '')
    if (!token) redirect('/reset-password?error=invalid')
    let ok = false
    try {
      ok = await updatePassword(token, password)
    } catch (error) {
      logger.error('reset_password_failed', { error: String(error) })
      ok = false
    }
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
            This reset link is invalid or has expired. Request a new one.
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
        </div>
        <Button type="submit" className="w-full">
          Update password
        </Button>
      </form>
    </AuthShell>
  )
}
