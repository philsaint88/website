import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { siteSnapshotSchema } from '@/components/builder/types'
import { BlockView } from '@/components/builder/BlockView'
import { siteUrl } from '@/lib/site'

// Serves many hosts from one path, so responses must never be shared/cached by
// path alone; render per request from the Host header.
export const dynamic = 'force-dynamic'

async function requestHost(): Promise<string> {
  const h = await headers()
  return (h.get('host') || '').split(':')[0].trim().toLowerCase()
}

/** Resolve the verified, published site mapped to the requesting host. */
const getDomainSite = cache(async (host: string) => {
  if (!host) return null
  const site = await prisma.site.findFirst({
    where: {
      customDomain: host,
      domainVerifiedAt: { not: null },
      published: true,
      deletedAt: null
    },
    select: { id: true, name: true }
  })
  if (!site) return null

  const version = await prisma.siteVersion.findFirst({
    where: { siteId: site.id },
    orderBy: { version: 'desc' },
    select: { snapshot: true }
  })
  const parsed = siteSnapshotSchema.safeParse(version?.snapshot)
  const pages = parsed.success ? parsed.data.pages : []
  return { site, pages }
})

function pagePathFromSegments(segments: string[] | undefined): string {
  return segments && segments.length > 0 ? `/${segments.join('/')}` : '/'
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ path?: string[] }>
}): Promise<Metadata> {
  const { path } = await params
  const host = await requestHost()
  const data = await getDomainSite(host)
  if (!data) return { title: 'Site not found', robots: { index: false, follow: false } }
  const pagePath = pagePathFromSegments(path)
  const canonical = `https://${host}${pagePath === '/' ? '' : pagePath}`
  const description = `${data.site.name} — published with Foundry.`
  return {
    metadataBase: new URL(`https://${host}`),
    title: data.site.name,
    description,
    alternates: { canonical },
    openGraph: { type: 'website', title: data.site.name, description, url: canonical }
  }
}

export default async function DomainSitePage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params
  const host = await requestHost()
  const data = await getDomainSite(host)
  if (!data) notFound()

  const pagePath = pagePathFromSegments(path)
  const page = data.pages.find((candidate) => candidate.path === pagePath)
  if (!page) notFound()

  return (
    <main className="min-h-screen">
      <div className="container mx-auto max-w-3xl space-y-8 px-6 py-20">
        {page.nodes.map((node) => (
          <BlockView key={node.id} node={node} surface="published" />
        ))}
      </div>
      <footer className="container mx-auto max-w-3xl px-6 pb-16">
        <a
          href={siteUrl()}
          className="inline-flex items-center gap-2 rounded-full border border-line/10 bg-surface/5 px-3.5 py-1.5 text-xs text-slate-400 transition hover:border-line/20 hover:text-slate-200"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-indigo-400 to-violet-400" />
          Built with Foundry
        </a>
      </footer>
    </main>
  )
}
