import { prisma } from '../db/prisma';

export interface AuditInput {
  actorUserId?: string | null;
  action: string;
  affectedRecord?: string | null;
  metadata?: Record<string, unknown>;
  reason?: string | null;
}

export async function recordAudit(input: AuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      affectedRecord: input.affectedRecord ?? null,
      metadata: input.metadata ?? undefined,
      reason: input.reason ?? null,
    },
  });
}