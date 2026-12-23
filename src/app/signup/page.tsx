import Link from 'next/link'
import type { Metadata } from 'next'
import { AuthShell } from '@/components/layout/AuthShell'
import { SignUpForm } from './SignUpForm'

export const metadata: Metadata = {
  title: 'Create your account',
  description: 'Create a free Foundry account and start building your first site in minutes.',
  alternates: { canonical: '/signup' }
}

export default function SignUpPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Start building your first site in minutes — no credit card required."
      footer={
        <>
          Already have an account?{' '}
          <Link
            href="/signin"
            className="font-medium text-indigo-300 transition hover:text-indigo-200"
          >
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm />
    </AuthShell>
  )
}
