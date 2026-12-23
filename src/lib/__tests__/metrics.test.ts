import { describe, it, expect, vi, afterEach } from 'vitest'
import { recordMetric } from '../metrics'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('recordMetric', () => {
  it('emits a countable metric event carrying the outcome', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})

    recordMetric('signup', 'success', { requestId: 'r1' })
    recordMetric('checkout', 'failure', { requestId: 'r2', planId: 'p1' })

    const success: Record<string, unknown> = JSON.parse(info.mock.calls[0][0] as string)
    expect(success).toMatchObject({
      event: 'metric',
      metric: 'signup',
      outcome: 'success',
      requestId: 'r1'
    })

    const failure: Record<string, unknown> = JSON.parse(info.mock.calls[1][0] as string)
    expect(failure).toMatchObject({ metric: 'checkout', outcome: 'failure', planId: 'p1' })
  })
})
