import { prisma } from '@/lib/prisma'
import { removeUpload } from '@/lib/storage'
import { logger } from '@/lib/logger'

const DEFAULT_GRACE_MS = 24 * 60 * 60 * 1000

/**
 * Find asset keys that are not referenced by any draft page or publish snapshot.
 * Pure so it can be unit-tested without a database.
 */
export function findOrphanAssetKeys<T extends { key: string }>(
  assets: T[],
  documents: unknown[]
): string[] {
  const haystack = documents.map((doc) => JSON.stringify(doc)).join('\n')
  return assets.filter((asset) => !haystack.includes(asset.key)).map((asset) => asset.key)
}

/**
 * Delete unreferenced assets that are older than the grace period. The grace
 * window protects uploads made while a draft has not been saved yet.
 */
export async function cleanupOrphanAssets(
  graceMs: number = DEFAULT_GRACE_MS
): Promise<{ scanned: number; removed: number }> {
  const cutoff = new Date(Date.now() - graceMs)
  const assets = await prisma.asset.findMany({
    where: { createdAt: { lt: cutoff } },
    select: { id: true, key: true }
  })
  if (assets.length === 0) return { scanned: 0, removed: 0 }

  const [pages, versions] = await Promise.all([
    prisma.page.findMany({ select: { data: true } }),
    prisma.siteVersion.findMany({ select: { snapshot: true } })
  ])
  const documents = [
    ...pages.map((page) => page.data),
    ...versions.map((version) => version.snapshot)
  ]

  const orphanKeys = findOrphanAssetKeys(assets, documents)
  if (orphanKeys.length === 0) return { scanned: assets.length, removed: 0 }

  const orphanIds = assets.filter((asset) => orphanKeys.includes(asset.key)).map((a) => a.id)
  const result = await prisma.asset.deleteMany({ where: { id: { in: orphanIds } } })
  for (const key of orphanKeys) {
    await removeUpload(key).catch((error) =>
      logger.warn('orphan_asset_file_delete_failed', { key, error })
    )
  }
  return { scanned: assets.length, removed: result.count }
}
