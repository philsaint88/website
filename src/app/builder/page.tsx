import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { BuilderClient } from './BuilderClient'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, getOwnedSite } from '@/lib/authz'
import { getCapabilities } from '@/lib/capabilities'
import { nodeTreeSchema, type BuilderNode } from '@/components/builder/types'
import { normalizePagePath } from '@/lib/pages'
import { logger } from '@/lib/logger'
import { REQUEST_ID_HEADER } from '@/lib/request-id'
import { AppHeader } from '@/components/layout/AppHeader'

export const metadata: Metadata = { title: 'Builder', robots: { index: false, follow: false } }

export default async function BuilderPage({
  searchParams
}: {
  searchParams: Promise<{ site?: string; page?: string }>
}) {
  const { site: siteId, page } = await searchParams
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined

  const user = await getCurrentUser()
  if (!user) redirect('/signin')

  const requestedPath = normalizePagePath(page ?? '/') ?? '/'
  let initialPath = requestedPath
  let initialNodes: BuilderNode[] = []
  let initialUpdatedAt: string | null = null
  let site: { slug: string | null; published: boolean; publishedAt: Date | null } | null = null
  let versions: { id: string; version: number; createdAt: Date }[] = []
  let pagePaths: string[] = ['/']

  if (siteId) {
    const owned = await getOwnedSite(siteId, user.id)
    if (!owned) notFound()
    site = { slug: owned.slug, published: owned.published, publishedAt: owned.publishedAt }

    const pages = await prisma.page.findMany({
      where: { siteId: owned.id },
      select: { path: true, data: true, updatedAt: true },
      orderBy: { path: 'asc' }
    })
    pagePaths = Array.from(new Set(['/', ...pages.map((p) => p.path)]))

    const currentPage = pages.find((p) => p.path === initialPath)
    if (initialPath !== '/' && !currentPage) notFound()

    const parsed = nodeTreeSchema.safeParse(currentPage?.data)
    if (currentPage && !parsed.success) {
      logger.warn('builder_page_data_invalid', {
        requestId,
        siteId: owned.id,
        path: initialPath,
        issues: parsed.error.issues.length
      })
    }
    initialNodes = parsed.success ? parsed.data : []
    initialUpdatedAt = currentPage?.updatedAt.toISOString() ?? null

    versions = await prisma.siteVersion.findMany({
      where: { siteId: owned.id },
      orderBy: { version: 'desc' },
      take: 20,
      select: { id: true, version: true, createdAt: true }
    })
  } else {
    initialPath = '/'
  }

  const { features: allowedTypes } = await getCapabilities(user)

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 py-8">
        {/* Keyed by site + page so switching pages remounts with fresh state. */}
        <BuilderClient
          key={`${siteId ?? 'new'}:${initialPath}`}
          initialNodes={initialNodes}
          initialUpdatedAt={initialUpdatedAt}
          initialPath={initialPath}
          pages={pagePaths}
          siteId={siteId}
          allowedTypes={allowedTypes}
          slug={site?.slug ?? null}
          published={site?.published ?? false}
          publishedAt={site?.publishedAt?.toISOString() ?? null}
          versions={versions.map((v) => ({
            id: v.id,
            version: v.version,
            createdAt: v.createdAt.toISOString()
          }))}
        />
      </main>
    </div>
  )
}
