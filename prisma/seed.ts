import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const email = 'test@example.com'
  const passwordHash = await bcrypt.hash('password', 10)
  await prisma.user.upsert({
    where: { email },
    update: { emailVerified: new Date() },
    create: { email, passwordHash, emailVerified: new Date() }
  })
  await prisma.subscriptionPlan.upsert({
    where: { name: 'Basic' },
    update: {},
    create: { name: 'Basic', priceCents: 0, features: ['text', 'button'] }
  })
}

main()
  .catch((error) => {
    console.error('Seed failed', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

