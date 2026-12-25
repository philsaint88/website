import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { AppHeader } from '@/components/layout/AppHeader'
import { ButtonLink } from '@/components/ui/Button'
import { ConfirmButton } from '@/components/ui/ConfirmButton'
import { isSubscriptionActive } from '@/lib/billing'
import { BlockView } from '@/components/builder/BlockView'
import {
  getBlockSpec,
  nodeTypeSchema,
  nodeTreeSchema,
  type BuilderNode,
  type NodeType
} from '@/components/builder/types'
import { renameSite, deleteSite } from './actions'

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false, follow: false } }

function money(cents: number) {
  return `$${(cents / 100).toFixed(0)}`
}

function featureLabel(feature: string): string {
  if ((nodeTypeSchema.options as readonly string[]).includes(feature)) {
    return getBlockSpec(feature as NodeType).label
  }
  return feature.replace(/[_-]/g, ' ')
}

const DASHBOARD_ERRORS: Record<string, string> = {
  'invalid-plan': 'That plan is not available for checkout.',
  checkout: 'We could not start checkout. Please try again.',
  billing: 'We could not open the billing portal. Please try again.',
  'no-subscription': 'Subscribe to a paid plan before managing billing.',
  'site-name': 'Enter a site name between 1 and 100 characters.',
  'site-not-found': 'That site could not be found.'
}

const DASHBOARD_NOTICES: Record<string, string> = {
  renamed: 'Site renamed.',
  deleted: 'Site deleted.'
}

export default async function DashboardPage({
  searchParams
}: {
  searchParams: Promise<{
    success?: string
    canceled?: string
    error?: string
    notice?: string
  }>
}) {
  const query = await searchParams
  const user = await getCurrentUser()
  if (!user) redirect('/signin')

  const sites = await prisma.site.findMany({
    where: { ownerId: user.id, deletedAt: null },
    select: {
      id: true,
      name: true,
      published: true,
      slug: true,
      customDomain: true,
      updatedAt: true,
      publishedAt: true,
      pages: { where: { path: '/' }, take: 1, select: { data: true } },
      _count: { select: { versions: true, inquiries: true } }
    },
    orderBy: { updatedAt: 'desc' }
  })
  const subscription = await prisma.userSubscription.findUnique({
    where: { userId: user.id },
    include: { plan: true }
  })
  const plans = await prisma.subscriptionPlan.findMany({
    select: { id: true, name: true, priceCents: true, features: true },
    orderBy: { priceCents: 'asc' }
  })

  const currentPlanName = subscription?.plan.name ?? 'Free'
  const subscriptionActive = isSubscriptionActive(subscription)
  const periodEnd = subscription?.currentPeriodEnd
    ? subscription.currentPeriodEnd.toLocaleDateString()
    : null
  const publishedCount = sites.filter((site) => site.published).length
  const draftCount = sites.length - publishedCount

  const siteCards = sites.map((site) => {
    const parsed = nodeTreeSchema.safeParse(site.pages[0]?.data)
    const nodes: BuilderNode[] = parsed.success ? parsed.data : []
    return {
      ...site,
      previewNodes: nodes
        .filter((node) => node.type !== 'navbar' && node.type !== 'footer')
        .slice(0, 3)
    }
  })

  // First-run guidance: hidden once every step is done.
  const checklist = [
    {
      label: 'Create your first site',
      href: '/builder',
      cta: 'Create a site',
      done: sites.length > 0
    },
    {
      label: 'Publish it to a live URL',
      href: sites[0] ? `/builder?site=${sites[0].id}` : '/builder',
      cta: 'Open the builder',
      done: sites.some((s) => s.published)
    },
    {
      label: 'Unlock every block and template',
      href: '#subscription',
      cta: 'View plans',
      done: subscriptionActive
    }
  ]
  const completedSteps = checklist.filter((step) => step.done).length

  const banner = query.success
    ? {
        tone: 'ok' as const,
        text: 'Payment received — your paid blocks and templates are unlocked.'
      }
    : query.canceled
      ? { tone: 'ok' as const, text: 'Checkout canceled. No charges were made.' }
      : query.notice
        ? { tone: 'ok' as const, text: DASHBOARD_NOTICES[query.notice] ?? 'Done.' }
        : query.error
          ? {
              tone: 'error' as const,
              text: DASHBOARD_ERRORS[query.error] ?? 'Something went wrong. Please try again.'
            }
          : null

  const stats = [
    { label: 'Current plan', value: currentPlanName },
    { label: 'Sites', value: String(sites.length) },
    { label: 'Published', value: String(publishedCount) },
    { label: 'Drafts', value: String(draftCount) }
  ]

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 space-y-10 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-strong">Dashboard</h1>
            <p className="mt-2 text-slate-400">Manage your sites, subscription and publishing.</p>
          </div>
          <ButtonLink href="/builder">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            New site
          </ButtonLink>
        </div>

        {banner && (
          <p
            role={banner.tone === 'error' ? 'alert' : 'status'}
            className={
              banner.tone === 'ok'
                ? 'rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200'
                : 'rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200'
            }
          >
            {banner.text}
          </p>
        )}

        {/* First-run checklist */}
        {completedSteps < checklist.length && (
          <section className="surface p-6 sm:p-7" aria-labelledby="get-started-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="get-started-heading" className="text-lg font-medium text-strong">
                  Get started
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {completedSteps} of {checklist.length} steps complete.
                </p>
              </div>
              <span className="text-xs uppercase tracking-widest text-slate-400">
                {Math.round((completedSteps / checklist.length) * 100)}%
              </span>
            </div>

            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface/5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                style={{ width: `${(completedSteps / checklist.length) * 100}%` }}
              />
            </div>

            <ul className="mt-5 space-y-2">
              {checklist.map((step) => (
                <li
                  key={step.label}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/5 bg-surface/[0.02] px-4 py-3"
                >
                  <span className="flex items-center gap-3 text-sm">
                    <span
                      aria-hidden="true"
                      className={
                        step.done
                          ? 'grid h-5 w-5 place-items-center rounded-full bg-emerald-500/20 text-emerald-300'
                          : 'grid h-5 w-5 place-items-center rounded-full border border-line/15 text-transparent'
                      }
                    >
                      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none">
                        <path
                          d="m5 13 4 4L19 7"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span className={step.done ? 'text-slate-400 line-through' : 'text-slate-100'}>
                      {step.label}
                    </span>
                  </span>
                  {!step.done && (
                    <Link
                      href={step.href}
                      className="rounded-lg border border-line/15 px-3 py-1.5 text-xs text-slate-200 transition hover:border-line/25 hover:bg-surface/5"
                    >
                      {step.cta}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="surface p-5">
              <p className="text-xs uppercase tracking-widest text-slate-500">{stat.label}</p>
              <p className="mt-2 text-2xl font-semibold text-strong">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Sites */}
        <section aria-labelledby="sites-heading">
          <div className="flex items-center justify-between">
            <h2 id="sites-heading" className="text-lg font-medium text-strong">
              Your sites
            </h2>
            {sites.length > 0 && (
              <span className="text-sm text-slate-500">{sites.length} total</span>
            )}
          </div>

          {sites.length === 0 ? (
            <div className="surface mt-4 flex flex-col items-center gap-4 px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-indigo-300 ring-1 ring-inset ring-line/10">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                  <path
                    d="M4 5h16v11H4zM9 19h6M12 16v3"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <div>
                <p className="font-medium text-strong">No sites yet</p>
                <p className="mt-1 text-sm text-slate-400">
                  Create your first site or start from a template.
                </p>
              </div>
              <div className="flex gap-3">
                <ButtonLink href="/builder">Create a site</ButtonLink>
                <ButtonLink href="/templates" variant="outline">
                  Browse templates
                </ButtonLink>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {siteCards.map((s) => (
                <article
                  key={s.id}
                  className="surface group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-line/20"
                >
                  <div className="relative h-36 overflow-hidden border-b border-line/5 bg-ink-900/60 p-3">
                    {s.previewNodes.length > 0 ? (
                      <>
                        <div className="pointer-events-none select-none space-y-2.5">
                          {s.previewNodes.map((node) => (
                            <BlockView key={node.id} node={node} surface="editor" />
                          ))}
                        </div>
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-ink-950 to-transparent" />
                      </>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center text-xs text-slate-500">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                          <path
                            d="M4 5h16v11H4zM9 19h6"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        Empty draft — open the builder to add blocks
                      </div>
                    )}
                    <span
                      className={
                        s.published
                          ? 'absolute right-3 top-3 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 backdrop-blur'
                          : 'absolute right-3 top-3 rounded-full bg-ink-950/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-400 backdrop-blur'
                      }
                    >
                      {s.published ? 'Published' : 'Draft'}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-medium text-strong">{s.name}</h3>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {s.customDomain
                            ? s.customDomain
                            : s.published && s.slug
                              ? `/${s.slug}`
                              : 'Not published yet'}{' '}
                          · Updated {new Date(s.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-surface/5 px-2 py-0.5 text-[11px] text-slate-400">
                        {s._count.versions} version{s._count.versions === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 text-sm">
                      <Link
                        href={`/builder?site=${s.id}`}
                        className="rounded-lg bg-surface/10 px-3 py-1.5 text-slate-100 transition hover:bg-surface/[0.16]"
                      >
                        Edit
                      </Link>
                      <Link
                        href={`/preview?site=${s.id}`}
                        className="rounded-lg border border-line/15 px-3 py-1.5 text-slate-300 transition hover:bg-surface/5"
                      >
                        Preview
                      </Link>
                      <Link
                        href={`/sites/${s.id}/domains`}
                        className="rounded-lg border border-line/15 px-3 py-1.5 text-slate-300 transition hover:bg-surface/5"
                      >
                        Domain
                      </Link>
                      <Link
                        href={`/sites/${s.id}/inquiries`}
                        className="rounded-lg border border-line/15 px-3 py-1.5 text-slate-300 transition hover:bg-surface/5"
                      >
                        Enquiries{s._count.inquiries ? ` · ${s._count.inquiries}` : ''}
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

                    <details className="mt-3 text-xs">
                      <summary className="cursor-pointer text-slate-500 transition hover:text-slate-300">
                        Manage
                      </summary>
                      <form action={renameSite} className="mt-2 flex items-center gap-2">
                        <input type="hidden" name="siteId" value={s.id} />
                        <input
                          name="name"
                          defaultValue={s.name}
                          maxLength={100}
                          required
                          aria-label={`Site name for ${s.name}`}
                          className="field h-8 min-w-0 flex-1 px-2 py-1 text-xs"
                        />
                        <button
                          type="submit"
                          className="h-8 shrink-0 rounded-lg border border-line/15 px-2.5 text-slate-200 transition hover:border-indigo-400/40 hover:text-indigo-200"
                        >
                          Rename
                        </button>
                      </form>
                      <form action={deleteSite} className="mt-2">
                        <input type="hidden" name="siteId" value={s.id} />
                        <ConfirmButton
                          type="submit"
                          confirmText={`Delete "${s.name}"? It will be removed from the dashboard and unpublished.`}
                          className="h-8 rounded-lg border border-rose-400/25 px-2.5 text-rose-200 transition hover:bg-rose-500/10"
                        >
                          Delete site
                        </ConfirmButton>
                      </form>
                    </details>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Subscription */}
        <section id="subscription" className="surface scroll-mt-24 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-medium text-strong">Subscription</h2>
              <p className="mt-1 text-sm text-slate-400">
                {subscriptionActive
                  ? `You're on the ${currentPlanName} plan${periodEnd ? ` — renews ${periodEnd}` : ''}.`
                  : subscription
                    ? `Your ${currentPlanName} plan is no longer active. Renew to unlock every block and template.`
                    : 'Upgrade to unlock every block and template.'}
              </p>
            </div>
            {subscription?.stripeCustomerId && (
              <form action="/api/stripe/create-portal-session" method="post">
                <button
                  type="submit"
                  className="rounded-xl border border-line/15 px-4 py-2 text-sm text-slate-200 transition hover:border-line/25 hover:bg-surface/5"
                >
                  Manage billing
                </button>
              </form>
            )}
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {plans.length === 0 && (
              <p className="text-sm text-slate-500">No plans available yet.</p>
            )}
            {plans.map((p) => {
              const current = subscription?.planId === p.id
              const isCurrentActive = current && subscriptionActive
              return (
                <div
                  key={p.id}
                  className={
                    isCurrentActive
                      ? 'rounded-2xl border border-indigo-400/40 bg-indigo-500/10 p-5'
                      : 'rounded-2xl border border-line/10 bg-surface/[0.02] p-5'
                  }
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-strong">{p.name}</p>
                    {isCurrentActive && (
                      <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-2xl font-semibold text-strong">
                    {money(p.priceCents)}
                    <span className="text-sm font-normal text-slate-500">/mo</span>
                  </p>
                  {p.features.length > 0 && (
                    <ul className="mt-4 flex flex-wrap gap-1.5">
                      {p.features.slice(0, 6).map((feature) => (
                        <li
                          key={feature}
                          className="rounded-md bg-surface/5 px-2 py-0.5 text-[11px] text-slate-300"
                        >
                          {featureLabel(feature)}
                        </li>
                      ))}
                      {p.features.length > 6 && (
                        <li className="rounded-md bg-surface/5 px-2 py-0.5 text-[11px] text-slate-500">
                          +{p.features.length - 6} more
                        </li>
                      )}
                    </ul>
                  )}
                  {p.priceCents > 0 ? (
                    <form
                      action="/api/stripe/create-checkout-session"
                      method="post"
                      className="mt-4"
                    >
                      <input type="hidden" name="planId" value={p.id} />
                      <button
                        type="submit"
                        disabled={isCurrentActive}
                        className="w-full rounded-xl border border-line/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-line/25 hover:bg-surface/5 disabled:pointer-events-none disabled:opacity-50"
                      >
                        {isCurrentActive
                          ? 'Active'
                          : current
                            ? `Renew ${p.name}`
                            : `Switch to ${p.name}`}
                      </button>
                    </form>
                  ) : (
                    <p className="mt-4 rounded-xl border border-line/10 px-4 py-2.5 text-center text-sm text-slate-400">
                      {isCurrentActive ? 'Current free plan' : 'Free plan'}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
