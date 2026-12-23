import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { getCapabilities } from '@/lib/capabilities'
import { parseTemplateData } from '@/components/builder/types'
import { BlockView } from '@/components/builder/BlockView'
import { AppHeader } from '@/components/layout/AppHeader'
import { ButtonLink } from '@/components/ui/Button'
import clsx from 'clsx'

export const metadata: Metadata = {
  title: 'Templates',
  robots: { index: false, follow: false }
}

const PLAN_ORDER: Record<string, number> = { Basic: 0, Pro: 1, Enterprise: 2 }

export default async function TemplatesPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; q?: string }>
}) {
  const { category, q } = await searchParams
  const user = await getCurrentUser()
  if (!user) {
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

  const { planName } = await getCapabilities(user)
  const allTemplates = await prisma.template.findMany({
    include: { plans: { select: { name: true } } },
    orderBy: { name: 'asc' }
  })

  const categories = Array.from(new Set(allTemplates.map((t) => t.category))).sort()
  const query = q?.trim().toLowerCase() ?? ''
  const visible = allTemplates.filter((template) => {
    const matchesCategory = !category || template.category === category
    const matchesQuery =
      !query || `${template.name} ${template.category}`.toLowerCase().includes(query)
    return matchesCategory && matchesQuery
  })
  const templates = visible
    .map((template) => {
      const data = parseTemplateData(template.data)
      const pages = data?.pages ?? []
      const nodes = pages.find((page) => page.path === '/')?.nodes ?? []
      const plans = template.plans
        .map((plan) => plan.name)
        .sort((a, b) => (PLAN_ORDER[a] ?? 9) - (PLAN_ORDER[b] ?? 9))
      return {
        ...template,
        nodes,
        pageCount: pages.length,
        plans,
        unlocked: template.plans.some((plan) => plan.name === planName)
      }
    })
    // Unlocked templates first, keeping the alphabetical order within each group.
    .sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || a.name.localeCompare(b.name))

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 space-y-8 py-10 sm:py-14">
        <div className="relative overflow-hidden rounded-[2rem] border border-line/10 bg-gradient-to-br from-indigo-500/[0.08] via-surface/[0.02] to-cyan-400/[0.05] px-6 py-8 sm:px-10 sm:py-11">
          <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-indigo-400/[0.08] blur-3xl" />
          <div className="relative flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-indigo-300">
                The Foundry collection
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-strong sm:text-5xl">
                Start with a stronger story.
              </h1>
              <p className="mt-3 max-w-xl leading-relaxed text-slate-400">
                Professionally structured starting points for real businesses, from first impression
                to the moment someone gets in touch.
              </p>
              <p className="mt-4 text-xs text-slate-500">
                {allTemplates.length} curated starting points across {categories.length} categories
                · Your {planName} plan
              </p>
            </div>
            <ButtonLink href="/builder" variant="outline">
              Build from a blank canvas
            </ButtonLink>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-b border-line/10 pb-5">
          <form action="/templates" method="get" className="flex w-full max-w-md gap-2">
            {category ? <input type="hidden" name="category" value={category} /> : null}
            <label className="sr-only" htmlFor="template-search">
              Search templates and categories
            </label>
            <input
              id="template-search"
              name="q"
              defaultValue={q}
              placeholder="Search the collection"
              className="field min-w-0 flex-1"
            />
            <button
              type="submit"
              className="rounded-xl border border-line/15 px-4 text-sm text-slate-200 transition hover:border-line/30 hover:bg-surface/5"
            >
              Search
            </button>
          </form>
          {categories.length > 1 && (
            <nav aria-label="Template categories" className="flex flex-wrap gap-2">
              <Link
                href={q ? `/templates?q=${encodeURIComponent(q)}` : '/templates'}
                aria-current={!category ? 'page' : undefined}
                className={clsx(
                  'rounded-full border px-3.5 py-1.5 text-xs transition',
                  !category
                    ? 'border-indigo-400/50 bg-indigo-500/10 text-indigo-100'
                    : 'border-line/10 text-slate-400 hover:border-line/25 hover:text-slate-200'
                )}
              >
                All <span className="ml-1 text-[10px] opacity-65">{allTemplates.length}</span>
              </Link>
              {categories.map((item) => (
                <Link
                  key={item}
                  href={`/templates?category=${encodeURIComponent(item)}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
                  aria-current={category === item ? 'page' : undefined}
                  className={clsx(
                    'rounded-full border px-3.5 py-1.5 text-xs transition',
                    category === item
                      ? 'border-indigo-400/50 bg-indigo-500/10 text-indigo-100'
                      : 'border-line/10 text-slate-400 hover:border-line/25 hover:text-slate-200'
                  )}
                >
                  {item}{' '}
                  <span className="ml-1 text-[10px] opacity-65">
                    {allTemplates.filter((template) => template.category === item).length}
                  </span>
                </Link>
              ))}
            </nav>
          )}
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
              <p className="font-medium text-strong">
                {category ? `No templates in ${category}` : 'No templates yet'}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                {category
                  ? 'Try another category or start from a blank site.'
                  : 'Start a blank site or upgrade your plan to unlock the template library.'}
              </p>
            </div>
            <div className="flex gap-3">
              <ButtonLink href="/builder">Start building</ButtonLink>
              {category ? (
                <ButtonLink href="/templates" variant="outline">
                  View all templates
                </ButtonLink>
              ) : (
                <ButtonLink href="/dashboard#subscription" variant="outline">
                  View plans
                </ButtonLink>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => (
              <article
                key={template.id}
                className="surface group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-line/20"
              >
                <div className="relative h-56 overflow-hidden border-b border-line/5 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_62%),linear-gradient(145deg,rgba(10,15,30,0.96),rgba(8,10,18,0.98))] p-4 sm:p-5">
                  <div className="pointer-events-none select-none space-y-3">
                    {template.nodes
                      .filter((node) => node.type !== 'navbar' && node.type !== 'footer')
                      .slice(0, 3)
                      .map((node) => (
                        <BlockView key={node.id} node={node} surface="editor" />
                      ))}
                  </div>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-ink-950 to-transparent" />
                  {!template.unlocked && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-ink-950/85 px-2.5 py-1 text-[11px] font-medium text-amber-200 backdrop-blur">
                      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" aria-hidden="true">
                        <rect
                          x="5"
                          y="11"
                          width="14"
                          height="9"
                          rx="2"
                          stroke="currentColor"
                          strokeWidth="1.8"
                        />
                        <path
                          d="M8 11V8a4 4 0 0 1 8 0v3"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                      Needs{' '}
                      {template.plans.find(
                        (plan) => PLAN_ORDER[plan] > (PLAN_ORDER[planName] ?? 0)
                      ) ?? template.plans[0]}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-medium text-strong">{template.name}</h2>
                      <p className="mt-1 line-clamp-2 max-w-sm text-xs leading-relaxed text-slate-500">
                        {template.nodes.find((node) => node.type === 'hero')?.props.subtitle ??
                          `${template.pageCount} pages · ${template.nodes.length} home sections, ready to make your own.`}
                      </p>
                    </div>
                    <span className="rounded-full bg-surface/5 px-2.5 py-0.5 text-[11px] text-slate-400">
                      {template.category}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {template.plans.map((plan) => (
                      <span
                        key={plan}
                        className={clsx(
                          'rounded-md px-2 py-0.5 text-[11px]',
                          plan === planName
                            ? 'bg-indigo-500/15 text-indigo-200'
                            : 'bg-surface/5 text-slate-500'
                        )}
                      >
                        {plan}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-1 items-end gap-2">
                    {template.unlocked ? (
                      <form action="/api/templates/apply" method="post" className="flex-1">
                        <input type="hidden" name="templateId" value={template.id} />
                        <button
                          type="submit"
                          className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-medium text-white shadow-glow transition hover:from-indigo-400 hover:to-violet-400"
                        >
                          Use this template
                        </button>
                      </form>
                    ) : (
                      <ButtonLink
                        href="/dashboard#subscription"
                        variant="outline"
                        className="flex-1"
                        size="sm"
                      >
                        Upgrade to use
                      </ButtonLink>
                    )}
                    <Link
                      href={`/templates/${template.id}`}
                      className="rounded-xl border border-line/15 px-3.5 py-2.5 text-sm text-slate-300 transition hover:border-line/25 hover:bg-surface/5"
                    >
                      Preview
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
