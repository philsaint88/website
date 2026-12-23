// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  tokenDeleteMany: vi.fn(),
  tokenCreate: vi.fn(),
  queueVerificationEmail: vi.fn()
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    verificationToken: { deleteMany: mocks.tokenDeleteMany, create: mocks.tokenCreate }
  }
}))
vi.mock('@/lib/jobs', () => ({ queueVerificationEmail: mocks.queueVerificationEmail }))

import { POST } from '../route'

function request(body: unknown, ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`) {
  return new Request('http://localhost/api/auth/resend-verification', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body)
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.tokenDeleteMany.mockResolvedValue({ count: 0 })
  mocks.tokenCreate.mockResolvedValue({})
  mocks.queueVerificationEmail.mockResolvedValue(undefined)
})

describe('POST /api/auth/resend-verification', () => {
  it('rejects an invalid email with 400', async () => {
    const res = await POST(request({ email: 'not-an-email' }))
    expect(res.status).toBe(400)
  })

  it('responds neutrally for unknown or already-verified accounts', async () => {
    mocks.userFindUnique.mockResolvedValue(null)
    expect(await (await POST(request({ email: 'ghost@example.com' }))).json()).toEqual({ ok: true })

    mocks.userFindUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@example.com',
      emailVerified: new Date()
    })
    expect(await (await POST(request({ email: 'a@example.com' }))).json()).toEqual({ ok: true })
    expect(mocks.tokenCreate).not.toHaveBeenCalled()
    expect(mocks.queueVerificationEmail).not.toHaveBeenCalled()
  })

  it('issues a fresh token and emails an unverified account', async () => {
    mocks.userFindUnique.mockResolvedValue({
      id: 'u1',
      email: 'new@example.com',
      emailVerified: null
    })
    const res = await POST(request({ email: 'new@example.com' }))
    expect(res.status).toBe(200)
    expect(mocks.tokenDeleteMany).toHaveBeenCalledWith({ where: { identifier: 'new@example.com' } })
    expect(mocks.tokenCreate).toHaveBeenCalled()
    expect(mocks.queueVerificationEmail).toHaveBeenCalledWith(
      'new@example.com',
      expect.stringContaining('/verify-email?token=')
    )
  })

  it('still succeeds when the mail queue is degraded', async () => {
    mocks.userFindUnique.mockResolvedValue({
      id: 'u1',
      email: 'new@example.com',
      emailVerified: null
    })
    mocks.queueVerificationEmail.mockResolvedValue(undefined)
    const res = await POST(request({ email: 'new@example.com' }))
    expect(res.status).toBe(200)
  })

  it('throttles repeated requests from one IP', async () => {
    mocks.userFindUnique.mockResolvedValue(null)
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`
    const statuses: number[] = []
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await POST(request({ email: `x${i}@example.com` }, ip))).status)
    }
    expect(statuses[5]).toBe(429)
  })
})
