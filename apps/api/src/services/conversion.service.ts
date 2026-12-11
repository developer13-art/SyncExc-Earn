import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma';
import { logger } from '../lib/logger';
import { calculateRewardSplit, creditPendingReward } from './reward.service';
import { notifyUser } from './notification.service';

export interface ProviderCallbackInput {
  providerName: string;
  externalTransactionId: string;
  trackingReference: string;
  amountKobo: number;
  currency?: string;
  status?: 'approved' | 'reversed';
  rawPayload: Record<string, unknown>;
}

const DEFAULT_USER_PERCENT = 70;
const DEFAULT_PLATFORM_PERCENT = 30;

export async function processProviderCallback(
  input: ProviderCallbackInput
): Promise<{ processed: boolean; reason?: string }> {
  const provider = await prisma.provider.findUnique({ where: { name: input.providerName } });
  if (!provider) {
    logger.warn({ provider: input.providerName }, 'Unknown provider callback');
    return { processed: false, reason: 'provider_not_found' };
  }

  const attempt = await prisma.taskAttempt.findUnique({
    where: { trackingReference: input.trackingReference },
    include: { conversion: true },
  });
  if (!attempt) {
    await prisma.providerCallback.create({
      data: {
        providerId: provider.id,
        externalTransactionId: input.externalTransactionId,
        trackingReference: input.trackingReference,
        callbackPayload: input.rawPayload as unknown as Prisma.InputJsonValue,
        signatureStatus: 'valid',
        processingStatus: 'failed',
      },
    });
    return { processed: false, reason: 'tracking_reference_not_found' };
  }

  const callbackLog = await prisma.providerCallback.create({
    data: {
      providerId: provider.id,
      externalTransactionId: input.externalTransactionId,
      trackingReference: input.trackingReference,
      callbackPayload: input.rawPayload as unknown as Prisma.InputJsonValue,
      signatureStatus: 'valid',
      processingStatus: 'received',
    },
  });

  if (input.status === 'reversed') {
    if (attempt.conversion) {
      await prisma.conversion.update({
        where: { id: attempt.conversion.id },
        data: { status: 'reversed', reversedAt: new Date() },
      });
      await prisma.providerCallback.update({
        where: { id: callbackLog.id },
        data: { processingStatus: 'processed', processedAt: new Date() },
      });
    }
    return { processed: true };
  }

  const existingConversion = await prisma.conversion.findUnique({
    where: {
      providerId_externalTransactionId: {
        providerId: provider.id,
        externalTransactionId: input.externalTransactionId,
      },
    },
  });
  if (existingConversion) {
    await prisma.providerCallback.update({
      where: { id: callbackLog.id },
      data: { processingStatus: 'duplicate', processedAt: new Date() },
    });
    return { processed: false, reason: 'duplicate' };
  }

  const split = calculateRewardSplit({
    originalAmount: input.amountKobo,
    originalCurrency: input.currency ?? 'NGN',
    userPercent: DEFAULT_USER_PERCENT,
    platformPercent: DEFAULT_PLATFORM_PERCENT,
    targetCurrency: 'NGN',
  });

  try {
    await prisma.$transaction(async (tx) => {
      const conversion = await tx.conversion.create({
        data: {
          providerId: provider.id,
          taskAttemptId: attempt.id,
          externalTransactionId: input.externalTransactionId,
          originalAmount: input.amountKobo,
          originalCurrency: input.currency ?? 'NGN',
          convertedAmount: split.convertedAmount,
          userReward: split.userReward,
          platformMargin: split.platformMargin,
          status: 'reported',
          conversionTimestamp: new Date(),
        },
      });

      await tx.taskAttempt.update({
        where: { id: attempt.id },
        data: { status: 'pending_verification', completedAt: new Date() },
      });

      await creditPendingReward(tx, {
        userId: attempt.userId,
        conversionId: conversion.id,
        amount: split.userReward,
        sourceReference: conversion.id,
      });

      await tx.providerCallback.update({
        where: { id: callbackLog.id },
        data: { processingStatus: 'processed', processedAt: new Date() },
      });
    });

    await notifyUser({
      userId: attempt.userId,
      type: 'reward',
      title: 'Task reward pending',
      body: `A reward of ${(split.userReward / 100).toFixed(2)} NGN is pending verification.`,
    });

    return { processed: true };
  } catch (error) {
    logger.error({ err: error, tracking: input.trackingReference }, 'Conversion processing failed');
    await prisma.providerCallback.update({
      where: { id: callbackLog.id },
      data: { processingStatus: 'failed', processedAt: new Date() },
    });
    return { processed: false, reason: 'processing_error' };
  }
}

export async function listConversionsForAdmin(input: {
  page: number;
  pageSize: number;
  status?: string;
  providerId?: string;
}): Promise<{ items: any[]; total: number }> {
  const where: Record<string, unknown> = {};
  if (input.status) where.status = input.status;
  if (input.providerId) where.providerId = input.providerId;

  const [conversions, total] = await Promise.all([
    prisma.conversion.findMany({
      where,
      include: {
        provider: true,
        taskAttempt: { include: { user: true, task: true } },
        rewardRecord: true,
      },
      orderBy: { createdAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
    }),
    prisma.conversion.count({ where }),
  ]);

  const items = conversions.map((c) => ({
    id: c.id,
    externalTransactionId: c.externalTransactionId,
    providerName: c.provider.name,
    userEmail: c.taskAttempt.user.email,
    taskTitle: c.taskAttempt.task.title,
    userRewardKobo: c.userReward,
    platformMarginKobo: c.platformMargin,
    status: c.status,
    rewardStatus: c.rewardRecord?.rewardStatus ?? null,
    createdAt: c.createdAt.toISOString(),
  }));

  return { items, total };
}