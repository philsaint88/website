// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  tokenCreate: vi.fn(),
  sendPasswordResetEmail: vi.fn()
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    passwordResetToken: { create: mocks.tokenCreate }
  }
}))
vi.mock('@/lib/mail', () => ({ sendPasswordResetEmail: mocks.sendPasswordResetEmail }))

import { POST } from '../route'

function request(body: unknown, ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`) {
  return new Request('http://localhost/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body)
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.tokenCreate.mockResolvedValue({})
  mocks.sendPasswordResetEmail.mockResolvedValue(undefined)
})

describe('POST /api/auth/forgot-password', () => {
  it('rejects an invalid email', async () => {
    expect((await POST(request({ email: 'nope' }))).status).toBe(400)
  })

  it('responds neutrally for unknown accounts', async () => {
    mocks.userFindUnique.mockResolvedValue(null)
    const res = await POST(request({ email: 'ghost@example.com' }))
    expect(await res.json()).toEqual({ ok: true })
    expect(mocks.tokenCreate).not.toHaveBeenCalled()
  })

  it('creates a reset token and emails a known account', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'u1', email: 'u@example.com' })
    const res = await POST(request({ email: 'u@example.com' }))
    expect(await res.json()).toEqual({ ok: true })
    expect(mocks.tokenCreate).toHaveBeenCalled()
    expect(mocks.sendPasswordResetEmail).toHaveBeenCalledWith(
      'u@example.com',
      expect.stringContaining('/reset-password?token=')
    )
  })

  it('still succeeds when email delivery fails', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'u1', email: 'u@example.com' })
    mocks.sendPasswordResetEmail.mockRejectedValue(new Error('smtp down'))
    expect((await POST(request({ email: 'u@example.com' }))).status).toBe(200)
  })

  it('returns 500 when the database fails', async () => {
    mocks.userFindUnique.mockRejectedValue(new Error('db down'))
    expect((await POST(request({ email: 'u@example.com' }))).status).toBe(500)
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
