import type { Metadata } from 'next'
import Link from 'next/link'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { AppHeader } from '@/components/layout/AppHeader'
import { ButtonLink } from '@/components/ui/Button'

export const metadata: Metadata = { title: 'Templates' }

export default async function TemplatesPage() {
  const session = await auth()
  if (!session?.user?.email) {
    return (
      <div className="flex min-h-screen flex-col">
        <AppHeader />
        <main className="container flex-1 py-20">
          <p className="text-slate-400">
            Please{' '}
            <Link href="/signin" className="text-indigo-300 hover:text-indigo-200">
              sign in
            </Link>{' '}
            to view templates.
          </p>
        </main>
      </div>
    )
  }

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  const sub = user
    ? await prisma.userSubscription.findUnique({
        where: { userId: user.id },
        include: { plan: true }
      })
    : null
  const planName = sub?.plan.name || 'Basic'
  const templates = await prisma.template.findMany({
    where:
      planName === 'Basic'
        ? { plans: { some: { name: 'Basic' } } }
        : planName === 'Pro'
          ? { plans: { some: { name: 'Pro' } } }
          : { plans: { some: { name: 'Enterprise' } } },
    select: { id: true, name: true, category: true }
  })

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={session.user.email} />
      <main className="container flex-1 space-y-8 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-strong">Templates</h1>
            <p className="mt-2 text-slate-400">
              Start from a curated layout. Available on your{' '}
              <span className="text-indigo-300">{planName}</span> plan.
            </p>
          </div>
          <ButtonLink href="/builder" variant="outline">
            Start from scratch
          </ButtonLink>
        </div>

        {templates.length === 0 ? (
          <div className="surface flex flex-col items-center gap-4 px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-indigo-300 ring-1 ring-inset ring-line/10">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                <path
                  d="M4 5h16v14H4zM4 9h16M9 9v10"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div>
              <p className="font-medium text-strong">No templates on this plan yet</p>
              <p className="mt-1 text-sm text-slate-400">
                Start a blank site or upgrade your plan to unlock the template library.
              </p>
            </div>
            <div className="flex gap-3">
              <ButtonLink href="/builder">Start building</ButtonLink>
              <ButtonLink href="/dashboard" variant="outline">
                View plans
              </ButtonLink>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t) => (
              <div
                key={t.id}
                className="surface group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-line/20"
              >
                <div className="relative h-40 overflow-hidden bg-gradient-to-br from-indigo-500/15 via-violet-500/10 to-fuchsia-500/15">
                  <div className="grid-lines absolute inset-0 opacity-40" />
                  <div className="absolute inset-4 space-y-2 rounded-xl border border-line/10 bg-ink-900/60 p-4 backdrop-blur">
                    <div className="h-2.5 w-1/2 rounded-full bg-gradient-to-r from-indigo-400/70 to-fuchsia-400/40" />
                    <div className="h-2 w-full rounded-full bg-surface/10" />
                    <div className="h-2 w-4/5 rounded-full bg-surface/10" />
                    <div className="mt-3 inline-flex rounded-md bg-gradient-to-r from-indigo-500 to-violet-500 px-2.5 py-1 text-[10px] font-medium text-white">
                      Button
                    </div>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-strong">{t.name}</p>
                    <span className="rounded-full bg-surface/5 px-2.5 py-0.5 text-[11px] text-slate-400">
                      {t.category}
                    </span>
                  </div>
                  <form action="/api/templates/apply" method="post" className="mt-4">
                    <input type="hidden" name="templateId" value={t.id} />
                    <button
                      type="submit"
                      className="w-full rounded-xl border border-line/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-line/25 hover:bg-surface/5"
                    >
                      Use this template
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
