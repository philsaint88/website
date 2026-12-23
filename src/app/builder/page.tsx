import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { BuilderClient } from './BuilderClient'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, getOwnedSite } from '@/lib/authz'
import { getUserAllowedFeatures } from '@/lib/billing'
import { nodeTreeSchema, type BuilderNode } from '@/components/builder/types'
import { logger } from '@/lib/logger'
import { REQUEST_ID_HEADER } from '@/lib/request-id'
import { AppHeader } from '@/components/layout/AppHeader'

export const metadata: Metadata = { title: 'Builder', robots: { index: false, follow: false } }

export default async function BuilderPage({
  searchParams
}: {
  searchParams: Promise<{ site?: string }>
}) {
  const { site: siteId } = await searchParams
  const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? undefined

  const user = await getCurrentUser()
  if (!user) redirect('/signin')

  let initialNodes: BuilderNode[] = []
  let initialUpdatedAt: string | null = null
  let site: { slug: string | null; published: boolean; publishedAt: Date | null } | null = null
  let versions: { id: string; version: number; createdAt: Date }[] = []

  if (siteId) {
    const owned = await getOwnedSite(siteId, user.id)
    if (!owned) notFound()
    site = { slug: owned.slug, published: owned.published, publishedAt: owned.publishedAt }
    const page = await prisma.page.findFirst({
      where: { siteId: owned.id, path: '/' },
      select: { data: true, updatedAt: true }
    })
    const parsed = nodeTreeSchema.safeParse(page?.data)
    if (page && !parsed.success) {
      logger.warn('builder_page_data_invalid', {
        requestId,
        siteId: owned.id,
        issues: parsed.error.issues.length
      })
    }
    initialNodes = parsed.success ? parsed.data : []
    initialUpdatedAt = page?.updatedAt.toISOString() ?? null
    versions = await prisma.siteVersion.findMany({
      where: { siteId: owned.id },
      orderBy: { version: 'desc' },
      take: 20,
      select: { id: true, version: true, createdAt: true }
    })
  }

  const allowedTypes = await getUserAllowedFeatures(user.id)

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 py-8">
        <BuilderClient
          initialNodes={initialNodes}
          initialUpdatedAt={initialUpdatedAt}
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
