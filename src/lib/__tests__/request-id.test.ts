import { describe, it, expect } from 'vitest'
import { REQUEST_ID_HEADER, newRequestId, requestIdFromHeaders } from '../request-id'

describe('request id', () => {
  it('mints a unique id per call', () => {
    expect(newRequestId()).not.toBe(newRequestId())
  })

  it('reads the id proxy.ts attached to the header', () => {
    expect(requestIdFromHeaders(new Headers({ [REQUEST_ID_HEADER]: 'abc' }))).toBe('abc')
    expect(requestIdFromHeaders(new Headers())).toBeUndefined()
  })
})
