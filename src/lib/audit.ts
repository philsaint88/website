import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'

export type AuditInput = {
  actorId?: string | null
  action: string
  targetType?: string
  targetId?: string
  metadata?: Record<string, unknown>
  ip?: string
}

/**
 * Append an audit record for a sensitive action. Never throws: an audit write
 * failure is logged but must not break the action that was already committed.
 */
export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        metadata: input.metadata ? (input.metadata as Prisma.InputJsonValue) : undefined,
        ip: input.ip ?? null
      }
    })
  } catch (error) {
    logger.error('audit_write_failed', { action: input.action, error })
  }
  logger.info('audit', { ...input })
}
