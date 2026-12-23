import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  assetFindMany: vi.fn(),
  assetDeleteMany: vi.fn(),
  pageFindMany: vi.fn(),
  versionFindMany: vi.fn(),
  removeUpload: vi.fn()
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    asset: { findMany: mocks.assetFindMany, deleteMany: mocks.assetDeleteMany },
    page: { findMany: mocks.pageFindMany },
    siteVersion: { findMany: mocks.versionFindMany }
  }
}))
vi.mock('@/lib/storage', () => ({ removeUpload: mocks.removeUpload }))

import { findOrphanAssetKeys, cleanupOrphanAssets } from '../asset-cleanup'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.assetDeleteMany.mockResolvedValue({ count: 0 })
  mocks.removeUpload.mockResolvedValue(undefined)
})

describe('findOrphanAssetKeys', () => {
  const assets = [{ key: 'used-1.png' }, { key: 'orphan.png' }, { key: 'used-2.jpg' }]

  it('keeps assets referenced by a draft page or a publish snapshot', () => {
    const documents = [
      { pages: [{ nodes: [{ type: 'image', props: { src: '/uploads/used-1.png' } }] }] },
      { snapshot: { pages: [{ nodes: [{ src: 'https://cdn.test/used-2.jpg' }] }] } }
    ]
    expect(findOrphanAssetKeys(assets, documents)).toEqual(['orphan.png'])
  })

  it('treats every asset as orphaned when nothing references them', () => {
    expect(findOrphanAssetKeys(assets, [])).toEqual(['used-1.png', 'orphan.png', 'used-2.jpg'])
  })
})

describe('cleanupOrphanAssets', () => {
  it('does nothing when there are no aged assets', async () => {
    mocks.assetFindMany.mockResolvedValue([])
    expect(await cleanupOrphanAssets()).toEqual({ scanned: 0, removed: 0 })
    expect(mocks.pageFindMany).not.toHaveBeenCalled()
  })

  it('deletes only unreferenced assets and their files', async () => {
    mocks.assetFindMany.mockResolvedValue([
      { id: 'a1', key: 'orphan.png' },
      { id: 'a2', key: 'used.png' }
    ])
    mocks.pageFindMany.mockResolvedValue([{ data: [{ props: { src: '/uploads/used.png' } }] }])
    mocks.versionFindMany.mockResolvedValue([])
    mocks.assetDeleteMany.mockResolvedValue({ count: 1 })

    expect(await cleanupOrphanAssets()).toEqual({ scanned: 2, removed: 1 })
    expect(mocks.assetDeleteMany).toHaveBeenCalledWith({ where: { id: { in: ['a1'] } } })
    expect(mocks.removeUpload).toHaveBeenCalledWith('orphan.png')
    expect(mocks.removeUpload).toHaveBeenCalledTimes(1)
  })

  it('leaves the database untouched when every asset is referenced', async () => {
    mocks.assetFindMany.mockResolvedValue([{ id: 'a1', key: 'used.png' }])
    mocks.pageFindMany.mockResolvedValue([{ data: [{ props: { src: '/uploads/used.png' } }] }])
    mocks.versionFindMany.mockResolvedValue([])
    expect(await cleanupOrphanAssets()).toEqual({ scanned: 1, removed: 0 })
    expect(mocks.assetDeleteMany).not.toHaveBeenCalled()
  })
})
