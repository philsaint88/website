import { PrismaClient } from '@prisma/client'

/**
 * Promote an existing account to SUPERADMIN.
 * Usage: npm run admin:promote -- you@example.com
 */
const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('Usage: npm run admin:promote -- <email>')
  process.exit(1)
}

process.loadEnvFile?.('.env')
const prisma = new PrismaClient()
try {
  const user = await prisma.user.update({
    where: { email },
    data: { role: 'SUPERADMIN' },
    select: { id: true, email: true, role: true }
  })
  console.log(
    `Promoted ${user.email} (${user.id}) to ${user.role}. Sign out and back in if the UI still shows the old role.`
  )
} catch (error) {
  console.error(`Could not promote ${email}:`, error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
