import NextAuth from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { prisma } from '@/lib/prisma'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { logger } from '@/lib/logger'
import { hasRole, isAppRole } from '@/lib/roles'

const authConfig = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'jwt' },
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      authorize: async (credentials) => {
        const email = String(credentials?.email || '')
          .trim()
          .toLowerCase()
        const password = String(credentials?.password || '')
        if (!email || !password) return null

        const user = await prisma.user.findUnique({ where: { email } })
        if (!user) return null

        const valid = await bcrypt.compare(password, user.passwordHash)
        if (!valid) return null

        // Unverified accounts must not sign in. Return null rather than a
        // distinct error so the response is indistinguishable from a bad
        // password (prevents account-enumeration via the login form).
        if (!user.emailVerified) {
          logger.warn('login_blocked_unverified', { email })
          return null
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name || undefined,
          role: isAppRole(user.role) ? user.role : 'CUSTOMER',
          tokenVersion: user.tokenVersion
        }
      }
    }),
    Credentials({
      id: 'impersonate',
      name: 'Impersonation',
      credentials: { token: { label: 'Token', type: 'text' } },
      authorize: async (credentials) => {
        const token = String(credentials?.token || '')
        if (!token) return null
        const row = await prisma.impersonationToken.findUnique({ where: { token } })
        if (!row || row.usedAt || row.expires < new Date()) return null

        const [admin, target] = await Promise.all([
          prisma.user.findUnique({ where: { id: row.adminId } }),
          prisma.user.findUnique({ where: { id: row.userId } })
        ])
        if (!admin || !target) return null
        const adminRole = isAppRole(admin.role) ? admin.role : 'CUSTOMER'
        if (!hasRole(adminRole, 'ADMIN')) return null
        if (target.role === 'SUPERADMIN' && adminRole !== 'SUPERADMIN') return null

        await prisma.impersonationToken.update({
          where: { token },
          data: { usedAt: new Date() }
        })
        logger.info('impersonation_started', {
          adminId: admin.id,
          targetId: target.id
        })
        return {
          id: target.id,
          email: target.email,
          name: target.name || undefined,
          role: isAppRole(target.role) ? target.role : 'CUSTOMER',
          tokenVersion: target.tokenVersion,
          impersonatorId: admin.id === target.id ? undefined : admin.id
        }
      }
    })
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        token.id = user.id
        token.role = isAppRole(user.role) ? user.role : 'CUSTOMER'
        token.tokenVersion = typeof user.tokenVersion === 'number' ? user.tokenVersion : 0
        if (typeof user.impersonatorId === 'string') token.impersonatorId = user.impersonatorId
      }
      return token
    },
    session: async ({ session, token }) => {
      // The `JWT` interface (from @auth/core) is not augmented, so read values
      // back with narrowing rather than a cast.
      session.user.id = typeof token.id === 'string' ? token.id : ''
      session.user.role = isAppRole(token.role) ? token.role : 'CUSTOMER'
      session.user.tokenVersion = typeof token.tokenVersion === 'number' ? token.tokenVersion : 0
      session.user.impersonatorId =
        typeof token.impersonatorId === 'string' ? token.impersonatorId : undefined
      return session
    }
  }
})

export const { handlers, auth, signIn, signOut } = authConfig
export const { GET, POST } = authConfig.handlers
