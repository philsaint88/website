import type { Metadata } from 'next'
import Link from 'next/link'
import { signIn } from '@/auth'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your Foundry account to keep building.',
  alternates: { canonical: '/signin' }
}

export default function SignInPage() {
  async function credentialsSignIn(formData: FormData) {
    'use server'
    const email = String(formData.get('email') || '')
    const password = String(formData.get('password') || '')
    await signIn('credentials', { email, password, redirectTo: '/dashboard' })
  }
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
            className="field"
          />
        </div>
        <Button type="submit" className="w-full">
          Sign in
        </Button>
      </form>
    </AuthShell>
  )
}
