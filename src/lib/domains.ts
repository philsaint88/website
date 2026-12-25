/**
 * Custom-domain helpers. Pure functions so they can be shared by the proxy
 * (edge/node runtime), server actions, the renderer and unit tests.
 */

/** Hostnames that belong to the app itself and can never be claimed as a site domain. */
export function appHosts(): string[] {
  const hosts = new Set<string>(['localhost', '127.0.0.1', '0.0.0.0'])
  for (const raw of [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.AUTH_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
  ]) {
    if (!raw) continue
    try {
      const url = new URL(raw.includes('://') ? raw : `https://${raw}`)
      hosts.add(url.hostname.toLowerCase())
    } catch {
      // Ignore malformed configuration; other hosts stay claimable.
    }
  }
  return [...hosts]
}

/**
 * Normalise user input into a bare hostname (no scheme, path, port or trailing
 * dot). Returns null when it is not a plausible public domain.
 */
export function normalizeDomain(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0]
    .replace(/\.$/, '')
  if (!host || host.length > 253) return null
  if (host === 'localhost' || /^\d+(\.\d+){3}$/.test(host)) return null
  const labels = host.split('.')
  if (labels.length < 2) return null
  const validLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
  if (!labels.every((label) => validLabel.test(label))) return null
  if (!/^[a-z]{2,}$/.test(labels[labels.length - 1])) return null
  return host
}

/** DNS TXT record name a customer points at the verification token. */
export function verificationRecordName(domain: string): string {
  return `_foundry-verification.${domain}`
}

/** Check whether any TXT record (which DNS may split into chunks) holds `token`. */
export function txtRecordsContain(records: string[][], token: string): boolean {
  if (!token) return false
  return records.some((chunks) => chunks.join('').trim() === token)
}
