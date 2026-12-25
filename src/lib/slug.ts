import { prisma } from '@/lib/prisma'

/**
 * Top-level paths that are owned by the app itself. A site slug may never
 * collide with one of these, otherwise the static route would shadow the
 * published site and the public URL would 404.
 */
export const RESERVED_SLUGS = new Set([
  'api',
  'builder',
  'dashboard',
  'preview',
  'templates',
  'signin',
  'signup',
  'verify-email',
  'reset-password',
  'resend-verification',
  'account',
  'sites',
  'domain-site',
  'admin',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml'
])

/** Convert arbitrary text into a URL-safe slug. Never returns an empty string. */
export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return base || 'site'
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8)
}

/**
 * Produce a slug that is URL-safe, non-reserved and unique across all sites.
 * Falls back to a timestamp suffix if the random attempts all collide.
 */
export async function generateUniqueSiteSlug(
  name: string,
  excludeSiteId?: string
): Promise<string> {
  const base = slugify(name)
  const candidates = [base, ...Array.from({ length: 5 }, () => `${base}-${randomSuffix()}`)]
  for (const candidate of candidates) {
    if (RESERVED_SLUGS.has(candidate)) continue
    const existing = await prisma.site.findUnique({
      where: { slug: candidate },
      select: { id: true }
    })
    if (!existing || existing.id === excludeSiteId) return candidate
  }
  return `${base}-${Date.now().toString(36)}`
}
