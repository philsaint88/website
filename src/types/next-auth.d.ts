import type { DefaultSession } from 'next-auth'
import type { AppRole } from '@/lib/roles'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      role: AppRole
      tokenVersion: number
      impersonatorId?: string
    } & DefaultSession['user']
  }

  interface User {
    role?: AppRole
    tokenVersion?: number
    impersonatorId?: string
  }
}
