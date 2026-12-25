import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { siteSnapshotSchema, siteThemeStyle } from '@/components/builder/types'
import { BlockView } from '@/components/builder/BlockView'

// Published sites are cached and only refreshed when a publish/unpublish action
// revalidates this path.
export const revalidate = 60

/**
 * Resolve a published site and its latest snapshot. Unpublished sites and sites
 * without a matching slug are indistinguishable from non-existent (404).
 */
const getPublishedSite = cache(async (slug: string) => {
  const site = await prisma.site.findFirst({
    where: { slug, published: true, deletedAt: null },
    select: { id: true, name: true, publishedAt: true }
  })
  if (!site) return null

  const version = await prisma.siteVersion.findFirst({
    where: { siteId: site.id },
    orderBy: { version: 'desc' },
    select: { snapshot: true }
  })
  const parsed = siteSnapshotSchema.safeParse(version?.snapshot)
  const nodes = parsed.success
    ? (parsed.data.pages.find((page) => page.path === '/')?.nodes ?? [])
    : []

  return { site, nodes }
})

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const data = await getPublishedSite(slug)
  if (!data) return { title: 'Site not found', robots: { index: false, follow: false } }
  const description = `${data.site.name} — published with Foundry.`
  return {
    title: data.site.name,
    description,
    alternates: { canonical: `/${slug}` },
    openGraph: { type: 'website', title: data.site.name, description, url: `/${slug}` }
  }
}

export default async function PublicSitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getPublishedSite(slug)
  if (!data) notFound()

  const { site, nodes } = data

  if (nodes.length === 0) {
    return (
      <main
        className="public-site light grid place-items-center px-6"
        style={siteThemeStyle(nodes)}
      >
        <div className="text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-strong">{site.name}</h1>
          <p className="mt-3 text-slate-400">This site has no content yet.</p>
        </div>
      </main>
    )
  }

  return (
    <main className="public-site light" style={siteThemeStyle(nodes)}>
      <div className="container mx-auto max-w-6xl space-y-12 px-6 py-20 sm:px-10 lg:py-24">
        {nodes.map((node) => (
          <BlockView key={node.id} node={node} surface="published" siteSlug={slug} />
        ))}
      </div>
      <footer className="container mx-auto max-w-6xl px-6 pb-16 sm:px-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-line/10 bg-surface/5 px-3.5 py-1.5 text-xs text-slate-400 transition hover:border-line/20 hover:text-slate-200"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-indigo-400 to-violet-400" />
          Built with Foundry
        </Link>
      </footer>
    </main>
  )
}
