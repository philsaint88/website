import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { AuthShell } from '@/components/layout/AuthShell'

export const metadata: Metadata = { title: 'Verify email', robots: { index: false, follow: false } }

// Consumes a single-use token on every request; never prerender or cache.
export const dynamic = 'force-dynamic'

async function verify(token: string) {
  const vt = await prisma.verificationToken.findUnique({ where: { token } })
  if (!vt) return false
  if (vt.expires < new Date()) return false
  await prisma.user.update({ where: { email: vt.identifier }, data: { emailVerified: new Date() } })
  await prisma.verificationToken.delete({ where: { token } })
  return true
}

export default async function VerifyEmailPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string }>
}) {
  let ok = false
  try {
    const { token } = await searchParams
    ok = token ? await verify(token) : false
  } catch (error) {
    logger.error('verify_email_failed', { error: String(error) })
    ok = false
  }
  if (ok) redirect('/signin')
  return (
    <AuthShell
      title="Verification failed"
      subtitle="This link is invalid or has expired. Request a new verification email and try again."
      footer={
        <>
          Need a new link?{' '}
          <Link
            href="/resend-verification"
            className="font-medium text-indigo-300 transition hover:text-indigo-200"
          >
            Resend verification email
          </Link>{' '}
          or{' '}
          <Link
            href="/signin"
            className="font-medium text-indigo-300 transition hover:text-indigo-200"
          >
            back to sign in
          </Link>
        </>
      }
    >
      <div className="surface space-y-3 p-6 text-sm">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-400/20">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
            <path
              d="M12 8v5M12 16.5v.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </span>
        <p className="font-medium text-strong">We couldn&apos;t verify your email</p>
        <p className="text-slate-400">
          Verification links expire after a short time for security. Request a fresh one using the
          resend link above.
        </p>
      </div>
    </AuthShell>
  )
}
