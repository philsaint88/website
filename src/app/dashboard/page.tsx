import type { Metadata } from 'next'
import Link from 'next/link'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { AppHeader } from '@/components/layout/AppHeader'
import { ButtonLink } from '@/components/ui/Button'
import { isSubscriptionActive } from '@/lib/billing'

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false, follow: false } }

function money(cents: number) {
  return `$${(cents / 100).toFixed(0)}`
}

export default async function DashboardPage() {
  const session = await auth()
  if (!session) {
    return (
      <div className="flex min-h-screen flex-col">
        <AppHeader />
        <main className="container flex-1 py-20">
          <p className="text-slate-400">
            Please{' '}
            <Link href="/signin" className="text-indigo-300 hover:text-indigo-200">
              sign in
            </Link>
            .
          </p>
        </main>
      </div>
    )
  }

  const user = await prisma.user.findUnique({ where: { email: session.user?.email || '' } })
  const sites = user
    ? await prisma.site.findMany({
        where: { ownerId: user.id, deletedAt: null },
        select: { id: true, name: true, published: true, slug: true },
        orderBy: { updatedAt: 'desc' }
      })
    : []
  const subscription = user
    ? await prisma.userSubscription.findUnique({
        where: { userId: user.id },
        include: { plan: true }
      })
    : null
  const plans = await prisma.subscriptionPlan.findMany({
    select: { id: true, name: true, priceCents: true },
    orderBy: { priceCents: 'asc' }
  })

  const currentPlanName = subscription?.plan.name ?? 'Free'
  const subscriptionActive = isSubscriptionActive(subscription)
  const periodEnd = subscription?.currentPeriodEnd
    ? subscription.currentPeriodEnd.toLocaleDateString()
    : null

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={session.user?.email} />
      <main className="container flex-1 space-y-10 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-white">Dashboard</h1>
            <p className="mt-2 text-slate-400">Manage your sites, subscription and publishing.</p>
          </div>
          <ButtonLink href="/builder">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            New site
          </ButtonLink>
        </div>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Current plan', value: currentPlanName },
            { label: 'Sites', value: String(sites.length) },
            { label: 'Status', value: subscriptionActive ? 'Active' : 'Free' }
          ].map((stat) => (
            <div key={stat.label} className="surface p-5">
              <p className="text-xs uppercase tracking-widest text-slate-500">{stat.label}</p>
              <p className="mt-2 text-2xl font-semibold text-white">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Subscription */}
        <section className="surface p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-medium text-white">Subscription</h2>
              <p className="mt-1 text-sm text-slate-400">
                {subscriptionActive
                  ? `You're on the ${currentPlanName} plan${periodEnd ? ` — renews ${periodEnd}` : ''}.`
                  : subscription
                    ? `Your ${currentPlanName} plan is no longer active. Renew to unlock every block and template.`
                    : 'Upgrade to unlock every block and template.'}
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {plans.length === 0 && <p className="text-sm text-slate-500">No plans available yet.</p>}
            {plans.map((p) => {
              const current = subscription?.planId === p.id
              return (
                <div
                  key={p.id}
                  className={
                    current
                      ? 'rounded-2xl border border-indigo-400/40 bg-indigo-500/10 p-5'
                      : 'rounded-2xl border border-white/10 bg-white/[0.02] p-5'
                  }
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-white">{p.name}</p>
                    {current && (
                      <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-2xl font-semibold text-white">
                    {money(p.priceCents)}
                    <span className="text-sm font-normal text-slate-500">/mo</span>
                  </p>
                  <form action="/api/stripe/create-checkout-session" method="post" className="mt-4">
                    <input type="hidden" name="planId" value={p.id} />
                    <button
                      type="submit"
                      disabled={current}
                      className="w-full rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-white/25 hover:bg-white/5 disabled:pointer-events-none disabled:opacity-50"
                    >
                      {current ? 'Active' : `Switch to ${p.name}`}
                    </button>
                  </form>
                </div>
              )
            })}
          </div>
        </section>

        {/* Sites */}
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium text-white">Your sites</h2>
            {sites.length > 0 && (
              <span className="text-sm text-slate-500">{sites.length} total</span>
            )}
          </div>

          {sites.length === 0 ? (
            <div className="surface mt-4 flex flex-col items-center gap-4 px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-indigo-300 ring-1 ring-inset ring-white/10">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                  <path d="M4 5h16v11H4zM9 19h6M12 16v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div>
                <p className="font-medium text-white">No sites yet</p>
                <p className="mt-1 text-sm text-slate-400">Create your first site or start from a template.</p>
              </div>
              <div className="flex gap-3">
                <ButtonLink href="/builder">Create a site</ButtonLink>
                <ButtonLink href="/templates" variant="outline">
                  Browse templates
                </ButtonLink>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sites.map((s) => (
                <div key={s.id} className="surface group flex flex-col p-5 transition hover:-translate-y-1 hover:border-white/20">
                  <div className="flex items-start justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-indigo-300 ring-1 ring-inset ring-white/10">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                        <path d="M4 5h16v11H4zM9 19h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span
                      className={
                        s.published
                          ? 'rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300'
                          : 'rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-400'
                      }
                    >
                      {s.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="mt-4 font-medium text-white">{s.name}</p>
                  <div className="mt-4 flex gap-2 text-sm">
                    <Link
                      href={`/builder?site=${s.id}`}
                      className="rounded-lg bg-white/10 px-3 py-1.5 text-slate-100 transition hover:bg-white/[0.16]"
                    >
                      Edit
                    </Link>
                    <Link
                      href={`/preview?site=${s.id}`}
                      className="rounded-lg border border-white/15 px-3 py-1.5 text-slate-300 transition hover:bg-white/5"
                    >
                      Preview
                    </Link>
                    {s.published && s.slug && (
                      <Link
                        href={`/${s.slug}`}
                        target="_blank"
                        className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-emerald-200 transition hover:bg-emerald-500/20"
                      >
                        Live
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
