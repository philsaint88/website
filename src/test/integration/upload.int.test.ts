import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// The real authz module pulls in next-auth (which needs the Next bundler), so
// stub `requireUser` and the error class the route relies on.
vi.mock('@/lib/authz', () => {
  class AuthzError extends Error {
    readonly status: number
    constructor(status: number, message: string) {
      super(message)
      this.name = 'AuthzError'
      this.status = status
    }
  }
  return { AuthzError, requireUser: vi.fn() }
})

import { prisma } from '@/lib/prisma'
import { requireUser, AuthzError } from '@/lib/authz'
import { resetDatabase, hasTestDatabase } from '@/test/db'
import { MAX_UPLOAD_BYTES } from '@/lib/validation'
import { POST as upload } from '@/app/api/uploads/route'

const describeDb = hasTestDatabase ? describe : describe.skip

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d
])
const user = { id: 'u1', email: 'owner@example.com', name: 'Owner', role: 'CUSTOMER' as const }

function uploadRequest(file?: File) {
  const form = new FormData()
  if (file) form.set('file', file)
  return new Request('http://localhost/api/uploads', { method: 'POST', body: form })
}

describeDb('POST /api/uploads', () => {
  let dir: string

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'uploads-int-'))
    process.env.UPLOAD_DIR = dir
    await resetDatabase()
    await prisma.user.create({
      data: { id: 'u1', email: 'owner@example.com', passwordHash: 'hash', role: 'CUSTOMER' }
    })
  })

  afterAll(async () => {
    delete process.env.UPLOAD_DIR
    await rm(dir, { recursive: true, force: true })
  })

  afterEach(() => {
    vi.mocked(requireUser).mockReset()
  })

  it('rejects unauthenticated uploads', async () => {
    vi.mocked(requireUser).mockRejectedValue(new AuthzError(401, 'Unauthorized'))
    const res = await upload(uploadRequest(new File([PNG_BYTES], 'a.png', { type: 'image/png' })))
    expect(res.status).toBe(401)
  })

  it('stores a valid image, records the asset and writes the file', async () => {
    vi.mocked(requireUser).mockResolvedValue(user)
    const res = await upload(uploadRequest(new File([PNG_BYTES], 'a.png', { type: 'image/png' })))
    expect(res.status).toBe(200)

    const body = (await res.json()) as { ok: boolean; asset: { id: string; url: string } }
    expect(body.ok).toBe(true)
    expect(body.asset.url).toMatch(/^\/uploads\/.+\.png$/)

    const record = await prisma.asset.findUniqueOrThrow({ where: { id: body.asset.id } })
    expect(record.ownerId).toBe('u1')
    expect(record.mimeType).toBe('image/png')
    expect(record.size).toBe(PNG_BYTES.byteLength)
    expect((await readFile(path.join(dir, record.key))).equals(PNG_BYTES)).toBe(true)
  })

  it('rejects a disallowed file type', async () => {
    vi.mocked(requireUser).mockResolvedValue(user)
    const before = await prisma.asset.count()
    const res = await upload(
      uploadRequest(new File(['hello'], 'notes.txt', { type: 'text/plain' }))
    )
    expect(res.status).toBe(400)
    expect(await prisma.asset.count()).toBe(before)
  })

  it('rejects an oversized file', async () => {
    vi.mocked(requireUser).mockResolvedValue(user)
    const big = new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'big.png', { type: 'image/png' })
    const res = await upload(uploadRequest(big))
    expect(res.status).toBe(400)
  })

  it('rejects content that does not match the declared image type', async () => {
    vi.mocked(requireUser).mockResolvedValue(user)
    const fake = new File([new TextEncoder().encode('not really a png')], 'fake.png', {
      type: 'image/png'
    })
    const res = await upload(uploadRequest(fake))
    expect(res.status).toBe(400)
  })

  it('rejects a request without a file field', async () => {
    vi.mocked(requireUser).mockResolvedValue(user)
    const res = await upload(uploadRequest())
    expect(res.status).toBe(400)
  })
})
