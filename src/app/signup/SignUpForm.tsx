'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'

type Status = 'idle' | 'loading' | 'done'

export function SignUpForm() {
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setStatus('loading')
    const form = new FormData(event.currentTarget)
    const body = {
      name: String(form.get('name') || ''),
      email: String(form.get('email') || ''),
      password: String(form.get('password') || '')
    }
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        setError(
          data.error && res.status < 500 ? data.error : 'Something went wrong. Please try again.'
        )
        setStatus('idle')
        return
      }
      setStatus('done')
    } catch {
      setError('Network error. Please try again.')
      setStatus('idle')
    }
  }

  if (status === 'done') {
    return (
      <div className="surface space-y-3 p-6 text-sm">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/20">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
            <path
              d="M5 12.5l4 4 10-10"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <p className="font-medium text-strong">Check your inbox</p>
        <p className="text-slate-400">
          We sent a verification link to your email. Confirm your address, then sign in to start
          building.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="name" className="block text-sm text-slate-300">
          Name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          placeholder="Ada Lovelace"
          autoComplete="name"
          className="field"
        />
      </div>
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
        <label htmlFor="password" className="block text-sm text-slate-300">
          Password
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
      {error && (
        <p className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={status === 'loading'}>
        {status === 'loading' ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  )
}
