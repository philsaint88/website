import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, getOwnedSite } from '@/lib/authz'
import { nodeTreeSchema, type BuilderNode } from '@/components/builder/types'
import { Logo } from '@/components/brand/Logo'
import { ButtonLink } from '@/components/ui/Button'

export const metadata: Metadata = { title: 'Preview', robots: { index: false, follow: false } }

export default async function PreviewPage({
  searchParams
}: {
  searchParams: Promise<{ site?: string }>
}) {
  const { site: siteId } = await searchParams

  const user = await getCurrentUser()
  if (!user) redirect('/signin')

  let site: { id: string; name: string } | null = null
  let nodes: BuilderNode[] = []

  if (siteId) {
    // Ownership is a precondition of the lookup — a site belonging to someone
    // else is treated as non-existent (404), never rendered.
    const owned = await getOwnedSite(siteId, user.id)
    if (!owned) notFound()
    site = { id: owned.id, name: owned.name }
    const page = await prisma.page.findFirst({
      where: { siteId: owned.id, path: '/' },
      select: { data: true }
    })
    const parsed = nodeTreeSchema.safeParse(page?.data)
    nodes = parsed.success ? parsed.data : []
  }

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-40 border-b border-line/5 bg-ink-950/70 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden max-w-[14rem] truncate text-sm text-slate-400 sm:inline">
              {site?.name ?? 'Untitled site'}
            </span>
            <ButtonLink
              href={siteId ? `/builder?site=${siteId}` : '/builder'}
              variant="outline"
              size="sm"
            >
              Edit site
            </ButtonLink>
          </div>
        </div>
      </div>

      <main className="container py-10">
        <div className="surface overflow-hidden rounded-4xl p-2 shadow-glow">
          <div className="flex items-center gap-1.5 px-3 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
            <span className="ml-3 rounded-md bg-surface/5 px-2 py-0.5 text-[11px] text-slate-400">
              {site
                ? `${site.name.toLowerCase().replace(/\s+/g, '-')}.foundry.app`
                : 'your-site.foundry.app'}
            </span>
          </div>
          <div className="rounded-2xl bg-ink-900/70 px-6 py-12 sm:px-16 sm:py-20">
            {nodes.length === 0 ? (
              <div className="mx-auto max-w-md rounded-2xl border border-dashed border-line/10 px-6 py-14 text-center">
                <p className="font-medium text-strong">Nothing to preview yet</p>
                <p className="mt-1 text-sm text-slate-400">
                  Add blocks in the builder and they&apos;ll appear here.
                </p>
                <ButtonLink href={siteId ? `/builder?site=${siteId}` : '/builder'} className="mt-6">
                  Open the builder
                </ButtonLink>
              </div>
            ) : (
              <div className="mx-auto max-w-2xl space-y-6">
                {nodes.map((node) => (
                  <RenderNode key={node.id} node={node} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

function RenderNode({ node }: { node: BuilderNode }) {
  const props = node.props
  if (node.type === 'text') {
    return <p className="text-lg leading-relaxed text-slate-200">{props.content ?? 'Text'}</p>
  }
  if (node.type === 'button') {
    return (
      <button className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2.5 text-sm font-medium text-white shadow-glow">
        {props.label ?? 'Button'}
      </button>
    )
  }
  if (node.type === 'image') {
    return (
      <Image
        className="rounded-2xl border border-line/10"
        src={props.src ?? 'https://via.placeholder.com/600'}
        alt={props.alt ?? 'Image'}
        width={600}
        height={360}
      />
    )
  }
  return null
}
