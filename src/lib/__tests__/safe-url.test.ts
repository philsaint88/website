import { describe, it, expect } from 'vitest'
import { safeHref, safeImageSrc } from '../safe-url'

describe('safeHref', () => {
  it('accepts relative paths, fragments and safe schemes', () => {
    expect(safeHref('/about')).toBe('/about')
    expect(safeHref('#pricing')).toBe('#pricing')
    expect(safeHref('https://example.com')).toBe('https://example.com')
    expect(safeHref('http://example.com')).toBe('http://example.com')
    expect(safeHref('mailto:hi@example.com')).toBe('mailto:hi@example.com')
    expect(safeHref('tel:+15551234')).toBe('tel:+15551234')
  })

  it('rejects script, data and protocol-relative URLs', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull()
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeNull()
    expect(safeHref('//evil.example.com')).toBeNull()
    expect(safeHref('')).toBeNull()
    expect(safeHref(undefined)).toBeNull()
  })
})

describe('safeImageSrc', () => {
  it('accepts local uploads and absolute http(s) URLs', () => {
    expect(safeImageSrc('/uploads/photo.png')).toBe('/uploads/photo.png')
    expect(safeImageSrc('https://cdn.example.com/photo.png')).toBe(
      'https://cdn.example.com/photo.png'
    )
  })

  it('rejects unsafe or malformed sources', () => {
    expect(safeImageSrc('javascript:alert(1)')).toBeNull()
    expect(safeImageSrc('data:image/png;base64,abc')).toBeNull()
    expect(safeImageSrc('//evil.example.com/a.png')).toBeNull()
    expect(safeImageSrc('')).toBeNull()
  })
})
