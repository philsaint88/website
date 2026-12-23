'use client'
import { useEffect } from 'react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { logger } from '@/lib/logger'

export default function Error({
  error,
  reset
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Structured so the message, digest and stack reach the log stream.
    logger.error('route_error', { digest: error.digest, error })
  }, [error])

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="surface w-full max-w-md p-8 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-400/20">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
            <path
              d="M12 8v5M12 16.5v.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </span>
        <h1 className="mt-5 text-xl font-semibold text-strong">Something went wrong</h1>
        <p className="mt-2 text-sm text-slate-400">
          An unexpected error interrupted this page. You can retry, or head back home.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button onClick={() => reset()}>Try again</Button>
          <ButtonLink href="/" variant="outline">
            Go home
          </ButtonLink>
        </div>
      </div>
    </div>
  )
}
