import type { MetadataRoute } from 'next'
import { absoluteUrl } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/dashboard',
          '/builder',
          '/preview',
          '/templates',
          '/account',
          '/sites',
          '/admin',
          '/domain-site',
          '/api/',
          '/verify-email',
          '/reset-password',
          '/resend-verification'
        ]
      }
    ],
    sitemap: absoluteUrl('/sitemap.xml')
  }
}
