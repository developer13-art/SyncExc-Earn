import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma';
import { logger } from '../lib/logger';

export interface RiskSignal {
  eventType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  userId?: string;
  details: Prisma.InputJsonObject;
}

export async function recordRiskEvent(signal: RiskSignal): Promise<void> {
  try {
    await prisma.riskEvent.create({
      data: {
        userId: signal.userId ?? null,
        eventType: signal.eventType,
        severity: signal.severity,
        details: signal.details,
      },
    });
  } catch (error) {
    logger.error({ err: error, signal }, 'Failed to record risk event');
  }
}

export async function checkWithdrawalRisk(input: {
  userId: string;
  amountKobo: number;
}): Promise<{ riskScore: number; factors: string[] }> {
  const factors: string[] = [];
  let riskScore = 0;

  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    include: {
      taskAttempts: {
        include: { conversion: true },
      },
    },
  });

  if (!user) {
    return { riskScore: 100, factors: ['user_not_found'] };
  }

  const accountAgeDays = (Date.now() - user.createdAt.getTime()) / 86400000;
  if (accountAgeDays < 3) {
    riskScore += 25;
    factors.push('account_under_3_days');
  } else if (accountAgeDays < 7) {
    riskScore += 10;
    factors.push('account_under_7_days');
  }

  if (!user.emailVerifiedAt) {
    riskScore += 15;
    factors.push('email_unverified');
  }

  if (!user.phoneVerifiedAt) {
    riskScore += 15;
    factors.push('phone_unverified');
  }

  const rejected = user.taskAttempts.filter((a) => a.conversion?.status === 'rejected').length;
  const approved = user.taskAttempts.filter((a) => a.conversion?.status === 'approved').length;
  const total = approved + rejected;

  if (total > 0) {
    const rejectionRate = rejected / total;
    if (rejectionRate > 0.5) {
      riskScore += 25;
      factors.push('high_rejection_rate');
    } else if (rejectionRate > 0.25) {
      riskScore += 10;
      factors.push('elevated_rejection_rate');
    }
  }

  const rapidWithdrawals = await prisma.withdrawal.count({
    where: {
      userId: input.userId,
      requestedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
  });

  if (rapidWithdrawals > 1) {
    riskScore += 20;
    factors.push('multiple_withdrawals_24h');
  }

  return { riskScore: Math.min(riskScore, 100), factors };
}

export async function listRiskEvents(input: {
  page: number;
  pageSize: number;
  severity?: string;
}): Promise<{ items: any[]; total: number }> {
  const where: Record<string, unknown> = {};
  if (input.severity) where.severity = input.severity;

  const [events, total] = await Promise.all([
    prisma.riskEvent.findMany({
      where,
      include: { user: true },
      orderBy: { createdAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
    }),
    prisma.riskEvent.count({ where }),
  ]);

  return {
    items: events.map((e) => ({
      id: e.id,
      userEmail: e.user?.email ?? null,
      eventType: e.eventType,
      severity: e.severity,
      status: e.status,
      details: e.details,
      createdAt: e.createdAt.toISOString(),
    })),
    total,
  };
}