import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { AuthError } from 'next-auth'
import { signIn } from '@/auth'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { peekRateLimit, rateLimit, clientIpFromHeaders } from '@/lib/rate-limit'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your Foundry account to keep building.',
  alternates: { canonical: '/signin' }
}

const LOGIN_LIMIT = 10
const LOGIN_WINDOW_MS = 60_000

/** Only allow same-origin relative paths as a post-login destination. */
function safeCallbackUrl(value: unknown): string {
  const raw = typeof value === 'string' ? value : ''
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : '/dashboard'
}

const ERROR_MESSAGES: Record<string, string> = {
  invalid: 'Incorrect email or password.',
  rate: 'Too many sign-in attempts. Please wait a minute and try again.'
}

export default async function SignInPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>
}) {
  const { error, callbackUrl } = await searchParams
  const callback = safeCallbackUrl(callbackUrl)

  async function credentialsSignIn(formData: FormData) {
    'use server'
    const email = String(formData.get('email') || '')
      .trim()
      .toLowerCase()
    const password = String(formData.get('password') || '')
    const target = safeCallbackUrl(formData.get('callbackUrl'))

    // Throttle failed attempts per-IP and per-account. Successful sign-ins are
    // never counted, which keeps normal usage unblocked. The proxy only sees
    // HTTP requests to the auth callback, so enforce it here for the
    // server-action sign-in path as well.
    const ip = clientIpFromHeaders(await headers())
    const keys = [`login:${ip}`, `login-account:${email}`]
    const checks = await Promise.all(keys.map((key) => peekRateLimit(key, LOGIN_LIMIT)))
    if (checks.some((allowed) => !allowed)) {
      redirect(`/signin?error=rate&callbackUrl=${encodeURIComponent(target)}`)
    }

    if (!email || !password) {
      redirect(`/signin?error=invalid&callbackUrl=${encodeURIComponent(target)}`)
    }

    try {
      await signIn('credentials', { email, password, redirectTo: target })
    } catch (signInError) {
      // NextAuth throws AuthError on bad credentials; redirect() throws a
      // different sentinel, so only map auth failures and rethrow the rest.
      if (signInError instanceof AuthError) {
        await Promise.all(keys.map((key) => rateLimit(key, LOGIN_LIMIT, LOGIN_WINDOW_MS)))
        redirect(`/signin?error=invalid&callbackUrl=${encodeURIComponent(target)}`)
      }
      throw signInError
    }
  }

  const errorMessage = error ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.invalid) : ''

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue building with Foundry."
      footer={
        <>
          New here?{' '}
          <Link
            href="/signup"
            className="font-medium text-indigo-300 transition hover:text-indigo-200"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form action={credentialsSignIn} className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callback} />
        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {errorMessage}
          </p>
        )}
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm text-slate-300">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            placeholder="you@example.com"
            autoComplete="email"
            className="field"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="block text-sm text-slate-300">
              Password
            </label>
            <Link
              href="/reset-password"
              className="text-xs text-slate-400 transition hover:text-indigo-300"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            required
            placeholder="••••••••"
            autoComplete="current-password"
            className="field"
          />
        </div>
        <Button type="submit" className="w-full">
          Sign in
        </Button>
        <p className="text-center text-xs text-slate-400">
          Never received your verification link?{' '}
          <Link
            href="/resend-verification"
            className="font-medium text-indigo-300 transition hover:text-indigo-200"
          >
            Resend it
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
