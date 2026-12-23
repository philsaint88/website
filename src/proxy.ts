import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { isProtectedPath } from '@/lib/routes'
import { appHosts } from '@/lib/domains'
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
  const pathname = req.nextUrl.pathname

  // Custom domains: when the Host is not one of the app's own hosts, serve the
  // verified published site mapped to that domain by rewriting into the
  // internal /domain-site renderer. App hosts skip the database entirely.
  const host = (req.headers.get('host') || '').split(':')[0].trim().toLowerCase()
  if (
    host &&
    !appHosts().includes(host) &&
    (req.method === 'GET' || req.method === 'HEAD') &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/_next/') &&
    pathname !== '/favicon.ico'
  ) {
    try {
      const site = await prisma.site.findFirst({
        where: {
          customDomain: host,
          domainVerifiedAt: { not: null },
          published: true,
          deletedAt: null
        },
        select: { slug: true }
      })
      if (site?.slug) {
        const url = req.nextUrl.clone()
        url.pathname = `/domain-site${pathname === '/' ? '' : pathname}`
        const rewrite = NextResponse.rewrite(url)
        rewrite.headers.set(REQUEST_ID_HEADER, requestId)
        return rewrite
      }
    } catch {
      // Never break app routing because the custom-domain lookup failed; fall
      // through to the normal app response below.
    }
  }

  if (pathname === '/api/auth/callback/credentials') {
    const limit = await rateLimit(`login:${clientIp(req)}`, LOGIN_LIMIT, LOGIN_WINDOW_MS)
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

  if (isProtectedPath(pathname)) {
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
  // Run on every route except static assets and uploads so custom-domain hosts
  // can be rewritten; protected-route checks are derived from src/lib/routes.ts.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|uploads/).*)']
}
