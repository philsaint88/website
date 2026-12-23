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
          '/api/',
          '/verify-email',
          '/reset-password'
        ]
      }
    ],
    sitemap: absoluteUrl('/sitemap.xml')
  }
}
