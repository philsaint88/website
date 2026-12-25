import { describe, it, expect } from 'vitest'
import { normalizeDomain, verificationRecordName, txtRecordsContain, appHosts } from '../domains'

describe('normalizeDomain', () => {
  it('accepts bare domains and strips scheme, path, port and trailing dot', () => {
    expect(normalizeDomain('Example.COM')).toBe('example.com')
    expect(normalizeDomain('https://example.com/path')).toBe('example.com')
    expect(normalizeDomain('http://www.example.co.uk:8080/x')).toBe('www.example.co.uk')
    expect(normalizeDomain('example.com.')).toBe('example.com')
  })

  it('rejects invalid or local hosts', () => {
    expect(normalizeDomain('')).toBeNull()
    expect(normalizeDomain('localhost')).toBeNull()
    expect(normalizeDomain('example')).toBeNull()
    expect(normalizeDomain('192.168.1.1')).toBeNull()
    expect(normalizeDomain('-bad.com')).toBeNull()
    expect(normalizeDomain('bad_.com')).toBeNull()
    expect(normalizeDomain('example.c')).toBeNull()
  })
})

describe('txtRecordsContain', () => {
  it('matches a token split across TXT chunks', () => {
    expect(txtRecordsContain([['foundry-', 'verify-123']], 'foundry-verify-123')).toBe(true)
  })

  it('does not match a different record or empty token', () => {
    expect(txtRecordsContain([['something-else']], 'foundry-verify-123')).toBe(false)
    expect(txtRecordsContain([['foundry-verify-123']], '')).toBe(false)
    expect(txtRecordsContain([], 'foundry-verify-123')).toBe(false)
  })
})

describe('verificationRecordName', () => {
  it('uses the documented TXT prefix', () => {
    expect(verificationRecordName('example.com')).toBe('_foundry-verification.example.com')
  })
})

describe('appHosts', () => {
  it('always reserves localhost and loopback', () => {
    expect(appHosts()).toEqual(expect.arrayContaining(['localhost', '127.0.0.1']))
  })
})
