import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { auth } from '@/auth'
import { isProtectedPath } from '@/lib/routes'
import { rateLimit, clientIp } from '@/lib/rate-limit'

// Blunt online brute force against the credentials sign-in endpoint.
const LOGIN_LIMIT = 10
const LOGIN_WINDOW_MS = 60_000

export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === '/api/auth/callback/credentials') {
    const limit = rateLimit(`login:${clientIp(req)}`, LOGIN_LIMIT, LOGIN_WINDOW_MS)
    if (!limit.ok) {
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
      )
    }
  }

  if (isProtectedPath(req.nextUrl.pathname)) {
    const session = await auth()
    if (!session) {
      const url = new URL('/signin', req.url)
      url.searchParams.set('callbackUrl', req.nextUrl.pathname + req.nextUrl.search)
      return NextResponse.redirect(url)
    }
  }
  return NextResponse.next()
}

export const config = {
  // Must stay in sync with PROTECTED_PREFIXES in src/lib/routes.ts.
  // The credentials callback is matched so sign-in attempts can be rate limited.
  matcher: [
    '/dashboard/:path*',
    '/builder/:path*',
    '/preview/:path*',
    '/templates/:path*',
    '/api/auth/callback/credentials'
  ]
}
