// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => {
  class AuthzError extends Error {
    readonly status: number
    constructor(status: number, message: string) {
      super(message)
      this.status = status
    }
  }
  return {
    requireUser: vi.fn(),
    assetCreate: vi.fn(),
    saveUpload: vi.fn(),
    AuthzError
  }
})

vi.mock('@/lib/authz', () => ({ requireUser: mocks.requireUser, AuthzError: mocks.AuthzError }))
vi.mock('@/lib/prisma', () => ({ prisma: { asset: { create: mocks.assetCreate } } }))
vi.mock('@/lib/storage', async () => {
  const actual = await vi.importActual<typeof import('@/lib/storage')>('@/lib/storage')
  return { ...actual, saveUpload: mocks.saveUpload }
})

import { POST } from '../route'

const user = { id: 'u1', email: 'u@example.com', name: 'U', role: 'CUSTOMER' as const }

function pngBytes(width = 100, height = 100): Uint8Array {
  const bytes = new Uint8Array(24)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

function request(file?: File) {
  const form = new FormData()
  if (file) form.set('file', file)
  return new Request('http://localhost/api/uploads', { method: 'POST', body: form })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.requireUser.mockResolvedValue(user)
  mocks.saveUpload.mockResolvedValue({ key: 'abc.png', url: '/uploads/abc.png' })
  mocks.assetCreate.mockResolvedValue({ id: 'a1', url: '/uploads/abc.png' })
})

describe('POST /api/uploads', () => {
  it('rejects unauthenticated callers', async () => {
    mocks.requireUser.mockRejectedValue(new mocks.AuthzError(401, 'Unauthorized'))
    const res = await POST(request(new File([pngBytes()], 'a.png', { type: 'image/png' })))
    expect(res.status).toBe(401)
  })

  it('rejects a missing file or unsupported type', async () => {
    expect((await POST(request())).status).toBe(400)
    const txt = new File(['hello'], 'a.txt', { type: 'text/plain' })
    expect((await POST(request(txt))).status).toBe(400)
  })

  it('rejects content whose magic bytes do not match the declared type', async () => {
    const fake = new File(['not a png'], 'a.png', { type: 'image/png' })
    expect((await POST(request(fake))).status).toBe(400)
  })

  it('rejects oversized dimensions', async () => {
    const huge = new File([pngBytes(9000, 100)], 'huge.png', { type: 'image/png' })
    const res = await POST(request(huge))
    expect(res.status).toBe(400)
    expect(mocks.saveUpload).not.toHaveBeenCalled()
  })

  it('stores a valid image and returns the asset', async () => {
    const res = await POST(request(new File([pngBytes()], 'a.png', { type: 'image/png' })))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      ok: true,
      asset: { id: 'a1', url: '/uploads/abc.png' }
    })
    expect(mocks.assetCreate).toHaveBeenCalled()
  })

  it('returns 500 when storage fails', async () => {
    mocks.saveUpload.mockRejectedValue(new Error('disk full'))
    const res = await POST(request(new File([pngBytes()], 'a.png', { type: 'image/png' })))
    expect(res.status).toBe(500)
  })
})
