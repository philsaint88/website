/**
 * Single source of truth for which routes require an authenticated session.
 *
 * `proxy.ts` exposes the same prefixes as static matcher literals (Next.js
 * requires the matcher to be statically analyzable) — keep the two in sync.
 */
export const PROTECTED_PREFIXES = [
  '/dashboard',
  '/builder',
  '/preview',
  '/templates',
  '/account',
  '/sites',
  '/admin'
] as const

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}
