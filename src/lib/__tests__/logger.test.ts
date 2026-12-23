import { describe, it, expect, vi, afterEach } from 'vitest'
import { logger } from '../logger'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('logger', () => {
  it('routes each level to the matching console method with metadata', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    logger.info('signup', { userId: 'u1' })
    logger.warn('slow_query', { ms: 1200 })
    logger.error('register_failed', { error: 'boom' })

    expect(info).toHaveBeenCalledWith('signup', { userId: 'u1' })
    expect(warn).toHaveBeenCalledWith('slow_query', { ms: 1200 })
    expect(error).toHaveBeenCalledWith('register_failed', { error: 'boom' })
  })
})
