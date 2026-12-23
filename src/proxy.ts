import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { auth } from '@/auth'
import { isProtectedPath } from '@/lib/routes'
import { rateLimit, clientIp } from '@/lib/rate-limit'
import { REQUEST_ID_HEADER, newRequestId } from '@/lib/request-id'

// Blunt online brute force against the credentials sign-in endpoint.
const LOGIN_LIMIT = 10
const LOGIN_WINDOW_MS = 60_000

export async function proxy(req: NextRequest) {
  // Guarantee a correlation id for every matched request: reuse the caller's
  // (or an upstream proxy's) value, otherwise mint one. It is forwarded onto
  // the request so handlers can log with it and echoed back on the response.
  const requestId = req.headers.get(REQUEST_ID_HEADER) || newRequestId()

  if (req.nextUrl.pathname === '/api/auth/callback/credentials') {
    const limit = rateLimit(`login:${clientIp(req)}`, LOGIN_LIMIT, LOGIN_WINDOW_MS)
    if (!limit.ok) {
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(limit.retryAfterSec), [REQUEST_ID_HEADER]: requestId }
        }
      )
    }
  }

  if (isProtectedPath(req.nextUrl.pathname)) {
    const session = await auth()
    if (!session) {
      const url = new URL('/signin', req.url)
      url.searchParams.set('callbackUrl', req.nextUrl.pathname + req.nextUrl.search)
      const redirect = NextResponse.redirect(url)
      redirect.headers.set(REQUEST_ID_HEADER, requestId)
      return redirect
    }
  }

  const requestHeaders = new Headers(req.headers)
  requestHeaders.set(REQUEST_ID_HEADER, requestId)
  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set(REQUEST_ID_HEADER, requestId)
  return response
}

export const config = {
  // The authenticated prefixes must stay in sync with PROTECTED_PREFIXES in
  // src/lib/routes.ts. All API routes are matched (for the request id + login
  // rate limiting) even though only some of them require a session.
  matcher: [
    '/dashboard/:path*',
    '/builder/:path*',
    '/preview/:path*',
    '/templates/:path*',
    '/api/:path*'
  ]
}
