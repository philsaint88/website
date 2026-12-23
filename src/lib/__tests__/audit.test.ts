import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  auditCreate: vi.fn(),
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
}))

vi.mock('@/lib/prisma', () => ({ prisma: { auditLog: { create: mocks.auditCreate } } }))
vi.mock('@/lib/logger', () => ({ logger: mocks.logger }))

import { logAudit } from '../audit'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.auditCreate.mockResolvedValue({})
})

describe('logAudit', () => {
  it('writes a structured audit row', async () => {
    await logAudit({
      actorId: 'u1',
      action: 'site.publish',
      targetType: 'site',
      targetId: 's1',
      metadata: { slug: 'acme' },
      ip: '203.0.113.7'
    })
    expect(mocks.auditCreate).toHaveBeenCalledWith({
      data: {
        actorId: 'u1',
        action: 'site.publish',
        targetType: 'site',
        targetId: 's1',
        metadata: { slug: 'acme' },
        ip: '203.0.113.7'
      }
    })
    expect(mocks.logger.info).toHaveBeenCalledWith(
      'audit',
      expect.objectContaining({ action: 'site.publish' })
    )
  })

  it('fills optional fields with null and never throws on write failure', async () => {
    mocks.auditCreate.mockRejectedValue(new Error('db down'))
    await expect(logAudit({ action: 'auth.password_reset' })).resolves.toBeUndefined()
    expect(mocks.auditCreate).toHaveBeenCalledWith({
      data: {
        actorId: null,
        action: 'auth.password_reset',
        targetType: null,
        targetId: null,
        metadata: undefined,
        ip: null
      }
    })
    expect(mocks.logger.error).toHaveBeenCalledWith(
      'audit_write_failed',
      expect.objectContaining({ action: 'auth.password_reset' })
    )
  })
})
