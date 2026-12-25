/**
 * Canonicalise a page path for a site: always leading slash, lowercase, no
 * duplicate/trailing slashes, and only URL-safe segments. Returns null when the
 * input cannot be a valid page path.
 */
export function normalizePagePath(input: string): string | null {
  let value = input.trim().toLowerCase()
  if (!value) return null
  if (!value.startsWith('/')) value = `/${value}`
  value = value.replace(/\/+/g, '/')
  if (value.length > 1) value = value.replace(/\/+$/, '')
  if (value === '/') return '/'
  if (value.length > 200) return null

  const segments = value.slice(1).split('/')
  if (segments.length > 10) return null
  const validSegment = /^[a-z0-9][a-z0-9-]{0,62}$/
  if (!segments.every((segment) => validSegment.test(segment))) return null
  return `/${segments.join('/')}`
}
