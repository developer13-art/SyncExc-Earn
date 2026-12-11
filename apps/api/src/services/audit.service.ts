import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma';

export interface AuditInput {
  actorUserId?: string | null;
  action: string;
  affectedRecord?: string | null;
  metadata?: Prisma.InputJsonObject;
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