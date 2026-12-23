import NextAuth from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { prisma } from '@/lib/prisma'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { logger } from '@/lib/logger'
import { isAppRole } from '@/lib/roles'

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
    })
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        token.id = user.id
        token.role = isAppRole(user.role) ? user.role : 'CUSTOMER'
        token.tokenVersion = typeof user.tokenVersion === 'number' ? user.tokenVersion : 0
      }
      return token
    },
    session: async ({ session, token }) => {
      // The `JWT` interface (from @auth/core) is not augmented, so read values
      // back with narrowing rather than a cast.
      session.user.id = typeof token.id === 'string' ? token.id : ''
      session.user.role = isAppRole(token.role) ? token.role : 'CUSTOMER'
      session.user.tokenVersion = typeof token.tokenVersion === 'number' ? token.tokenVersion : 0
      return session
    }
  }
})

export const { handlers, auth, signIn, signOut } = authConfig
export const { GET, POST } = authConfig.handlers
