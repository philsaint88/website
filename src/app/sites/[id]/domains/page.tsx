import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser, getOwnedSite } from '@/lib/authz'
import { verificationRecordName } from '@/lib/domains'
import { AppHeader } from '@/components/layout/AppHeader'
import { Button } from '@/components/ui/Button'
import { saveDomain, verifyDomain, removeDomain } from './actions'

export const metadata: Metadata = {
  title: 'Custom domain',
  robots: { index: false, follow: false }
}

const ERRORS: Record<string, string> = {
  invalid: 'Enter a valid domain such as www.example.com.',
  reserved: 'That domain belongs to the app and cannot be used.',
  taken: 'That domain is already connected to another site.',
  missing: 'Add a domain first.',
  verify: 'We could not find the verification TXT record yet. DNS can take a few minutes.'
}

const NOTICES: Record<string, string> = {
  saved: 'Domain saved. Add the TXT record below, then verify.',
  verified: 'Domain verified! Your published site now serves on this domain.',
  removed: 'Domain disconnected.'
}

export default async function DomainPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string; saved?: string; verified?: string; removed?: string }>
}) {
  const { id } = await params
  const query = await searchParams
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const site = await getOwnedSite(id, user.id)
  if (!site) notFound()

  const noticeKey = query.verified
    ? 'verified'
    : query.saved
      ? 'saved'
      : query.removed
        ? 'removed'
        : null
  const errorMessage = query.error ? (ERRORS[query.error] ?? 'Something went wrong.') : null
  const verified = Boolean(site.domainVerifiedAt)

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 space-y-8 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link href="/dashboard" className="text-sm text-slate-400 hover:text-indigo-300">
              ← Back to dashboard
            </Link>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-strong">
              Custom domain
            </h1>
            <p className="mt-2 text-slate-400">
              Connect a domain to <span className="text-slate-200">{site.name}</span>.
            </p>
          </div>
          <span
            className={
              site.published
                ? 'rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300'
                : 'rounded-full bg-surface/5 px-3 py-1 text-xs font-medium text-slate-400'
            }
          >
            {site.published ? 'Published' : 'Draft — publish to go live'}
          </span>
        </div>

        {noticeKey && (
          <p
            role="status"
            className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200"
          >
            {NOTICES[noticeKey]}
          </p>
        )}
        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {errorMessage}
          </p>
        )}

        <section className="surface p-6 sm:p-8">
          <h2 className="text-lg font-medium text-strong">Domain</h2>
          <form action={saveDomain} className="mt-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="siteId" value={site.id} />
            <label className="min-w-[16rem] flex-1 space-y-1.5">
              <span className="text-sm text-slate-300">Domain</span>
              <input
                name="domain"
                defaultValue={site.customDomain ?? ''}
                placeholder="www.example.com"
                className="field"
              />
            </label>
            <Button type="submit">Save domain</Button>
          </form>
        </section>

        {site.customDomain && site.domainVerifyToken && (
          <section className="surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-medium text-strong">Ownership verification</h2>
              <span
                className={
                  verified
                    ? 'rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300'
                    : 'rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-200'
                }
              >
                {verified ? 'Verified' : 'Pending'}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Create a <span className="text-slate-200">TXT</span> record for{' '}
              <code className="rounded bg-surface/5 px-1.5 py-0.5 text-slate-200">
                {site.customDomain}
              </code>
              , then verify.
            </p>
            <dl className="mt-4 grid gap-3 sm:grid-cols-[14rem_1fr]">
              <dt className="text-sm text-slate-400">Type</dt>
              <dd className="text-sm text-slate-100">TXT</dd>
              <dt className="text-sm text-slate-400">Name / host</dt>
              <dd className="break-all font-mono text-sm text-slate-100">
                {verificationRecordName(site.customDomain)}
              </dd>
              <dt className="text-sm text-slate-400">Value</dt>
              <dd className="break-all font-mono text-sm text-slate-100">
                {site.domainVerifyToken}
              </dd>
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
              {!verified && (
                <form action={verifyDomain}>
                  <input type="hidden" name="siteId" value={site.id} />
                  <Button type="submit">Verify domain</Button>
                </form>
              )}
              <form action={removeDomain}>
                <input type="hidden" name="siteId" value={site.id} />
                <Button type="submit" variant="outline">
                  Disconnect domain
                </Button>
              </form>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Also point an A/CNAME record for the domain at this deployment so traffic reaches the
              app. Custom domains serve the latest published snapshot only.
            </p>
          </section>
        )}
      </main>
    </div>
  )
}
