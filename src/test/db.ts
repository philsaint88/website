import { prisma } from '@/lib/prisma'

/** True when a disposable test database has been configured. */
export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL)

/**
 * Delete every row from the tables the integration suites touch, respecting
 * foreign-key order. Safe to call repeatedly; assumes a disposable database.
 */
export async function resetDatabase(): Promise<void> {
  await prisma.auditLog.deleteMany()
  await prisma.job.deleteMany()
  await prisma.impersonationToken.deleteMany()
  await prisma.processedWebhookEvent.deleteMany()
  await prisma.asset.deleteMany()
  await prisma.userSubscription.deleteMany()
  await prisma.passwordResetToken.deleteMany()
  await prisma.verificationToken.deleteMany()
  await prisma.account.deleteMany()
  await prisma.session.deleteMany()
  await prisma.siteVersion.deleteMany()
  await prisma.page.deleteMany()
  await prisma.site.deleteMany()
  await prisma.user.deleteMany()
  await prisma.template.deleteMany()
  await prisma.subscriptionPlan.deleteMany()
}
