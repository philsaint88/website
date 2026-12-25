import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { getCapabilities } from '@/lib/capabilities'
import { parseTemplateData, siteThemeStyle } from '@/components/builder/types'
import { BlockView } from '@/components/builder/BlockView'
import { AppHeader } from '@/components/layout/AppHeader'
import { ButtonLink } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'Template preview',
  robots: { index: false, follow: false }
}

export default async function TemplatePreviewPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const { id } = await params
  const query = await searchParams
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const { planName } = await getCapabilities(user)

  const template = await prisma.template.findUnique({
    where: { id },
    include: { plans: { select: { name: true } } }
  })
  if (!template) notFound()

  const data = parseTemplateData(template.data)
  const pages = data?.pages ?? []
  const selectedPage = pages.find((page) => page.path === (query.page ?? '/')) ?? pages[0]
  const nodes = selectedPage?.nodes ?? []
  const planNames = template.plans.map((plan) => plan.name)
  const unlocked = template.plans.some((plan) => plan.name === planName)

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 space-y-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link href="/templates" className="text-sm text-slate-400 hover:text-indigo-300">
              ← All templates
            </Link>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-strong">
              {template.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-surface/5 px-2.5 py-0.5 text-slate-400">
                {template.category}
              </span>
              {planNames.map((plan) => (
                <span
                  key={plan}
                  className={
                    plan === planName
                      ? 'rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-indigo-200'
                      : 'rounded-full bg-surface/5 px-2.5 py-0.5 text-slate-500'
                  }
                >
                  {plan}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unlocked ? (
              <form action="/api/templates/apply" method="post">
                <input type="hidden" name="templateId" value={template.id} />
                <button
                  type="submit"
                  className="inline-flex h-11 items-center rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 text-sm font-medium text-white shadow-glow transition hover:from-indigo-400 hover:to-violet-400"
                >
                  Use this template
                </button>
              </form>
            ) : (
              <ButtonLink href="/dashboard#subscription">Upgrade to use</ButtonLink>
            )}
          </div>
        </div>

        {!unlocked && (
          <p className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-100">
            This is a preview. Your {planName} plan does not include this template — upgrade to
            apply it to a new site.
          </p>
        )}

        {pages.length > 1 && (
          <nav
            aria-label="Template pages"
            className="flex flex-wrap gap-2 border-b border-line/10 pb-3"
          >
            {pages.map((page) => {
              const active = page.path === selectedPage?.path
              return (
                <Link
                  key={page.path}
                  href={`/templates/${template.id}?page=${encodeURIComponent(page.path)}`}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'rounded-lg bg-surface/10 px-3 py-1.5 text-sm font-medium text-strong'
                      : 'rounded-lg px-3 py-1.5 text-sm text-slate-400 transition hover:bg-surface/5 hover:text-strong'
                  }
                >
                  {page.title}
                </Link>
              )
            })}
          </nav>
        )}

        <div className="surface overflow-hidden rounded-4xl p-2 shadow-glow">
          <div className="flex items-center gap-1.5 px-3 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
            <span className="ml-3 rounded-md bg-surface/5 px-2 py-0.5 text-[11px] text-slate-400">
              {template.name.toLowerCase().replace(/\s+/g, '-')}.foundry.app
              {selectedPage && selectedPage.path !== '/' ? selectedPage.path : ''}
            </span>
          </div>
          <div
            className="public-site light rounded-2xl px-6 py-12 sm:px-12 sm:py-16"
            style={siteThemeStyle(nodes)}
          >
            {nodes.length === 0 ? (
              <p className="text-center text-sm text-slate-500">This template is empty.</p>
            ) : (
              <div className="mx-auto max-w-6xl space-y-10 sm:space-y-14">
                {nodes.map((node) => (
                  <BlockView key={node.id} node={node} surface="template-preview" />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
