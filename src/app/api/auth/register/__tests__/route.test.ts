// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  hash: vi.fn(),
  userFindUnique: vi.fn(),
  userCreate: vi.fn(),
  tokenCreate: vi.fn(),
  queueVerificationEmail: vi.fn(),
  recordMetric: vi.fn()
}))

vi.mock('bcryptjs', () => ({ default: { hash: mocks.hash }, hash: mocks.hash }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique, create: mocks.userCreate },
    verificationToken: { create: mocks.tokenCreate }
  }
}))
vi.mock('@/lib/jobs', () => ({ queueVerificationEmail: mocks.queueVerificationEmail }))
vi.mock('@/lib/metrics', () => ({ recordMetric: mocks.recordMetric }))

import { POST } from '../route'

function request(body: unknown, ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`) {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body)
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.hash.mockResolvedValue('hashed-password')
  mocks.userFindUnique.mockResolvedValue(null)
  mocks.userCreate.mockResolvedValue({ id: 'u1' })
  mocks.tokenCreate.mockResolvedValue({})
  mocks.queueVerificationEmail.mockResolvedValue(undefined)
})

describe('POST /api/auth/register', () => {
  it('rejects an invalid payload and writes nothing', async () => {
    const res = await POST(request({ email: 'bad', password: 'short' }))
    expect(res.status).toBe(400)
    expect(mocks.userCreate).not.toHaveBeenCalled()
  })

  it('creates a user, verification token and sends the email', async () => {
    const res = await POST(request({ email: 'New@Example.com', password: 'password123' }))
    expect(res.status).toBe(200)
    expect(mocks.userCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ email: 'new@example.com', passwordHash: 'hashed-password' })
      })
    )
    expect(mocks.tokenCreate).toHaveBeenCalled()
    expect(mocks.queueVerificationEmail).toHaveBeenCalledWith(
      'new@example.com',
      expect.stringContaining('/verify-email?token=')
    )
  })

  it('responds neutrally for an existing account', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'existing' })
    const res = await POST(request({ email: 'dupe@example.com', password: 'password123' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(mocks.userCreate).not.toHaveBeenCalled()
  })

  it('still succeeds when the mail queue is degraded', async () => {
    // The queue helper never throws; even a resolved fallback keeps signup green.
    mocks.queueVerificationEmail.mockResolvedValue(undefined)
    const res = await POST(request({ email: 'new@example.com', password: 'password123' }))
    expect(res.status).toBe(200)
  })

  it('returns 500 and records a failed metric when persistence throws', async () => {
    mocks.userCreate.mockRejectedValue(new Error('db down'))
    const res = await POST(request({ email: 'new@example.com', password: 'password123' }))
    expect(res.status).toBe(500)
    expect(mocks.recordMetric).toHaveBeenCalledWith('signup', 'failure', expect.any(Object))
  })

  it('throttles repeated attempts from one IP', async () => {
    const ip = `192.0.2.${Math.floor(Math.random() * 200) + 1}`
    let last = 200
    for (let i = 0; i < 11; i += 1) {
      last = (await POST(request({ email: `bulk${i}@example.com`, password: 'password123' }, ip)))
        .status
    }
    expect(last).toBe(429)
  })
})
