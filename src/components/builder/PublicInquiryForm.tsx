'use client'

import { useEffect, useState, type FormEvent } from 'react'

export function PublicInquiryForm({
  siteSlug,
  preview = false,
  formTitle = 'Send an enquiry',
  nameLabel = 'Your name',
  emailLabel = 'Email address',
  subjectLabel = 'What can we help with?',
  messageLabel = 'Your message',
  submitLabel = 'Send enquiry'
}: {
  siteSlug: string
  preview?: boolean
  formTitle?: string
  nameLabel?: string
  emailLabel?: string
  subjectLabel?: string
  messageLabel?: string
  submitLabel?: string
}) {
  const [state, setState] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const home = params.get('home')
    setSubject(params.get('subject') ?? (home ? `Question about ${home}` : ''))
    setMessage(params.get('message') ?? (home ? `I would like to learn more about ${home}.` : ''))
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    setState('submitting')
    try {
      const response = await fetch('/api/public-inquiries', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          siteSlug,
          name: formData.get('name'),
          email: formData.get('email'),
          subject: formData.get('subject'),
          message: formData.get('message'),
          website: formData.get('website')
        })
      })
      if (!response.ok) throw new Error('Could not submit enquiry')
      form.reset()
      setSubject('')
      setMessage('')
      setState('sent')
    } catch {
      setState('error')
    }
  }

  return (
    <form
      onSubmit={preview ? (event) => event.preventDefault() : submit}
      className="mt-10 grid gap-4 border-t border-line/15 pt-8 sm:grid-cols-2"
    >
      <h3 className="text-2xl font-semibold tracking-tight text-strong sm:col-span-2">
        {formTitle}
      </h3>
      <label className="space-y-1.5 text-sm text-slate-600">
        <span>{nameLabel}</span>
        <input
          name="name"
          autoComplete="name"
          maxLength={100}
          required
          disabled={preview}
          className="w-full rounded-lg border border-line/20 bg-white px-3.5 py-3 text-base text-strong outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
        />
      </label>
      <label className="space-y-1.5 text-sm text-slate-600">
        <span>{emailLabel}</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          disabled={preview}
          className="w-full rounded-lg border border-line/20 bg-white px-3.5 py-3 text-base text-strong outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
        />
      </label>
      <label className="space-y-1.5 text-sm text-slate-600 sm:col-span-2">
        <span>{subjectLabel}</span>
        <input
          name="subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          maxLength={160}
          disabled={preview}
          className="w-full rounded-lg border border-line/20 bg-white px-3.5 py-3 text-base text-strong outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
        />
      </label>
      <label className="space-y-1.5 text-sm text-slate-600 sm:col-span-2">
        <span>{messageLabel}</span>
        <textarea
          name="message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={5}
          maxLength={5000}
          required
          disabled={preview}
          className="w-full resize-y rounded-lg border border-line/20 bg-white px-3.5 py-3 text-base text-strong outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
        />
      </label>
      <label className="sr-only" aria-hidden="true">
        Leave this field empty
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={preview || state === 'submitting'}
          className={`inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-wait ${state === 'submitting' ? 'opacity-60' : ''}`}
        >
          {state === 'submitting' ? 'Sending…' : submitLabel}
        </button>
        {!preview && (
          <p className="mt-2 text-xs text-slate-500">
            Your details go to the owner of this site so they can reply.
          </p>
        )}
        <p aria-live="polite" className="mt-3 min-h-5 text-sm text-slate-600">
          {state === 'sent'
            ? 'Thanks. Your enquiry has been sent.'
            : state === 'error'
              ? 'We could not send that message. Please try again or use the contact details above.'
              : preview
                ? 'Enquiries are saved to the site inbox.'
                : ''}
        </p>
      </div>
    </form>
  )
}
