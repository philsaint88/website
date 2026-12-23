// Importing the env module validates required configuration at boot and fails
// fast (naming the offending variable) rather than surfacing errors per query.
import '@/lib/env'
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined }

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

