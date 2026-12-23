import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthShell } from '@/components/layout/AuthShell'
import { ResendVerificationForm } from './ResendVerificationForm'

export const metadata: Metadata = {
  title: 'Resend verification',
  robots: { index: false, follow: false }
}

export default function ResendVerificationPage() {
  return (
    <AuthShell
      title="Resend verification link"
      subtitle="Enter the email you signed up with and we'll send a fresh verification link."
      footer={
        <>
          Already verified?{' '}
          <Link
            href="/signin"
            className="font-medium text-indigo-300 transition hover:text-indigo-200"
          >
            Back to sign in
          </Link>
        </>
      }
    >
      <ResendVerificationForm />
    </AuthShell>
  )
}
