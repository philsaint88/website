/**
 * URL sanitisation for user-authored builder content. The builder stores raw
 * strings, so every renderer and the server-side validator share these checks to
 * stop unsafe schemes (`javascript:`, `data:`, protocol-relative `//host`) from
 * ever reaching an anchor or image element.
 */

/** Allow same-origin paths, fragments, and the safe explicit schemes. */
export function safeHref(href?: string): string | null {
  const value = href?.trim()
  if (!value) return null
  if (value.startsWith('#')) return value
  if (value.startsWith('/') && !value.startsWith('//')) return value
  if (/^(https?:|mailto:|tel:)/i.test(value)) return value
  return null
}

/** Allow same-origin paths and absolute http(s) URLs for image sources. */
export function safeImageSrc(src?: string): string | null {
  const value = src?.trim()
  if (!value) return null
  if (value.startsWith('/') && !value.startsWith('//')) return value
  if (/^https?:\/\//i.test(value)) return value
  return null
}
