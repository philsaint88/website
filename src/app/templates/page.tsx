import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { getCapabilities } from '@/lib/capabilities'
import { parseTemplateData } from '@/components/builder/types'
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
      const pageTitles = pages.map((page) => page.title)
      const plans = template.plans
        .map((plan) => plan.name)
        .sort((a, b) => (PLAN_ORDER[a] ?? 9) - (PLAN_ORDER[b] ?? 9))
      return {
        ...template,
        nodes,
        pageCount: pages.length,
        pageTitles,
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
                Complete websites for real businesses
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-strong sm:text-5xl">
                Choose a complete website.
              </h1>
              <p className="mt-3 max-w-xl leading-relaxed text-slate-400">
                Preview all six pages, then customize the design, content and working enquiry flow
                for the business you are building.
              </p>
              <p className="mt-4 text-xs text-slate-500">
                {allTemplates.length} websites across {categories.length} categories · 6 pages in
                every template · Your {planName} plan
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
            {templates.map((template) => {
              const hero = template.nodes.find((node) => node.type === 'hero')
              const heroImage = typeof hero?.props.src === 'string' ? hero.props.src : ''
              const heroEyebrow =
                typeof hero?.props.eyebrow === 'string' ? hero.props.eyebrow : template.category
              const heroTitle =
                typeof hero?.props.content === 'string' ? hero.props.content : template.name
              const heroSubtitle =
                typeof hero?.props.subtitle === 'string' ? hero.props.subtitle : ''
              return (
                <article
                  key={template.id}
                  className="surface group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-line/20"
                >
                  <div className="relative isolate flex h-56 overflow-hidden border-b border-line/5 bg-slate-950 p-4 sm:p-5">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 -z-20 bg-cover bg-center transition duration-700 group-hover:scale-105"
                      style={{
                        backgroundImage: heroImage
                          ? `url("${heroImage}")`
                          : 'radial-gradient(ellipse at 70% 20%, rgba(99,102,241,.28), transparent 55%)'
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/90 via-slate-950/55 to-slate-950/15"
                    />
                    <div className="flex w-full flex-col justify-between gap-4">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/80">
                        <span className="rounded-full border border-white/20 bg-slate-950/35 px-2.5 py-1 backdrop-blur-sm">
                          {template.category}
                        </span>
                        <span className="rounded-full border border-white/20 bg-slate-950/35 px-2.5 py-1 backdrop-blur-sm">
                          {template.pageCount} pages
                        </span>
                      </div>
                      <div className="max-w-[88%]">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-white/70">
                          {heroEyebrow}
                        </p>
                        <h3 className="mt-2 line-clamp-2 text-2xl font-semibold leading-[1.05] tracking-[-0.035em] text-white">
                          {heroTitle}
                        </h3>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/75">
                          {heroSubtitle}
                        </p>
                      </div>
                    </div>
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
                        <p className="mt-2 text-[10px] font-medium uppercase tracking-[0.12em] text-slate-500">
                          {template.pageCount}-page website
                          {template.pageTitles.length > 0
                            ? ` · ${template.pageTitles.slice(0, 4).join(' · ')}${template.pageTitles.length > 4 ? ` · +${template.pageTitles.length - 4}` : ''}`
                            : ''}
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
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
