import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { prisma } from '@/lib/prisma'
import { resetDatabase, hasTestDatabase } from '@/test/db'
import { POST as register } from '@/app/api/auth/register/route'

const describeDb = hasTestDatabase ? describe : describe.skip

function registerRequest(body: unknown, ip: string) {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body)
  })
}

describeDb('POST /api/auth/register', () => {
  beforeAll(async () => {
    await resetDatabase()
  })

  afterEach(async () => {
    await resetDatabase()
  })

  it('creates a CUSTOMER with a hashed password and a verification token', async () => {
    const res = await register(
      registerRequest(
        { email: 'New@Example.com', password: 'password123', name: 'New' },
        '203.0.113.1'
      )
    )

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })

    const user = await prisma.user.findUnique({ where: { email: 'new@example.com' } })
    expect(user).not.toBeNull()
    expect(user?.role).toBe('CUSTOMER')
    expect(user?.passwordHash).not.toBe('password123')

    const token = await prisma.verificationToken.findFirst({
      where: { identifier: 'new@example.com' }
    })
    expect(token).not.toBeNull()
  })

  it('rejects an invalid payload with 400 and writes nothing', async () => {
    const res = await register(
      registerRequest({ email: 'not-an-email', password: 'short' }, '203.0.113.2')
    )
    expect(res.status).toBe(400)
    expect(await prisma.user.count()).toBe(0)
  })

  it('responds neutrally for an existing account without duplicating it', async () => {
    await prisma.user.create({
      data: { email: 'dupe@example.com', passwordHash: 'existing-hash', role: 'CUSTOMER' }
    })

    const res = await register(
      registerRequest({ email: 'dupe@example.com', password: 'password123' }, '203.0.113.3')
    )

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(await prisma.user.count({ where: { email: 'dupe@example.com' } })).toBe(1)
  })

  it('throttles repeated attempts from a single IP', async () => {
    const ip = '203.0.113.4'
    const statuses: number[] = []
    for (let i = 0; i < 11; i += 1) {
      const res = await register(
        registerRequest({ email: `bulk${i}@example.com`, password: 'password123' }, ip)
      )
      statuses.push(res.status)
    }

    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true)
    expect(statuses[10]).toBe(429)
  })
})
