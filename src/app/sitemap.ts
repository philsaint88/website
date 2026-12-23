import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { absoluteUrl } from '@/lib/site'

// Published sites are read at request time so the build never depends on the
// database being reachable.
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/templates'), changeFrequency: 'weekly', priority: 0.6 },
    { url: absoluteUrl('/signup'), changeFrequency: 'monthly', priority: 0.4 },
    { url: absoluteUrl('/signin'), changeFrequency: 'monthly', priority: 0.3 }
  ]

  const sites = await prisma.site.findMany({
    where: { published: true, deletedAt: null },
    select: { slug: true, publishedAt: true },
    orderBy: { publishedAt: 'desc' },
    take: 5000
  })

  const publishedRoutes: MetadataRoute.Sitemap = sites.map((site) => ({
    url: absoluteUrl(`/${site.slug}`),
    lastModified: site.publishedAt ?? undefined,
    changeFrequency: 'weekly',
    priority: 0.8
  }))

  return [...staticRoutes, ...publishedRoutes]
}
