import { describe, it, expect, vi, afterEach } from 'vitest'
import { logger } from '../logger'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('logger', () => {
  it('emits one structured JSON record per call, routed by level', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    logger.info('signup', { requestId: 'r1', userId: 'u1' })
    logger.warn('slow_query', { ms: 1200 })
    logger.error('register_failed', { error: new Error('boom') })

    expect(info).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledTimes(1)

    const infoRecord: Record<string, unknown> = JSON.parse(info.mock.calls[0][0] as string)
    expect(infoRecord).toMatchObject({
      level: 'info',
      event: 'signup',
      requestId: 'r1',
      userId: 'u1'
    })
    expect(typeof infoRecord.time).toBe('string')

    const warnRecord: Record<string, unknown> = JSON.parse(warn.mock.calls[0][0] as string)
    expect(warnRecord).toMatchObject({ level: 'warn', event: 'slow_query', ms: 1200 })
  })

  it('flattens an Error so its message and stack survive serialization', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    logger.error('register_failed', { requestId: 'r1', error: new Error('boom') })

    const record: Record<string, unknown> = JSON.parse(error.mock.calls[0][0] as string)
    const serialized = record.error as { name: string; message: string; stack: string }
    expect(record).toMatchObject({ level: 'error', event: 'register_failed', requestId: 'r1' })
    expect(serialized.name).toBe('Error')
    expect(serialized.message).toBe('boom')
    expect(serialized.stack).toContain('boom')
  })
})
