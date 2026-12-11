import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma';
import { LEDGER_ACCOUNT_CODES } from '@syncexc/shared';
import { postTransactionWithClient } from './ledger.service';
import { notifyUser } from './notification.service';

export interface RewardCalculationInput {
  originalAmount: number;
  originalCurrency: string;
  userPercent: number;
  platformPercent: number;
  targetCurrency: string;
}

export function calculateRewardSplit(input: RewardCalculationInput): {
  convertedAmount: number;
  userReward: number;
  platformMargin: number;
} {
  const convertedAmount = input.originalAmount;
  const userReward = Math.floor((convertedAmount * input.userPercent) / 100);
  const platformMargin = convertedAmount - userReward;
  return { convertedAmount, userReward, platformMargin };
}

export async function creditPendingReward(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    conversionId: string;
    amount: number;
    sourceReference: string;
  }
): Promise<void> {
  await tx.rewardRecord.create({
    data: {
      userId: input.userId,
      conversionId: input.conversionId,
      amount: input.amount,
      rewardStatus: 'pending',
    },
  });

  await postTransactionWithClient(tx, {
    transactionType: 'reward.pending',
    description: 'Pending user reward recognized',
    sourceReference: input.sourceReference,
    lines: [
      {
        accountCode: LEDGER_ACCOUNT_CODES.PLATFORM_OPERATING_REVENUE,
        debitKobo: input.amount,
      },
      {
        accountCode: LEDGER_ACCOUNT_CODES.PENDING_USER_REWARDS,
        creditKobo: input.amount,
      },
    ],
  });
}

export async function approveReward(
  rewardRecordId: string,
  adminUserId: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const reward = await tx.rewardRecord.findUnique({
      where: { id: rewardRecordId },
      include: { conversion: true },
    });
    if (!reward) throw new Error('Reward record not found');
    if (reward.rewardStatus !== 'pending') {
      throw new Error(`Cannot approve reward in status ${reward.rewardStatus}`);
    }

    await tx.rewardRecord.update({
      where: { id: reward.id },
      data: { rewardStatus: 'available' },
    });

    await tx.conversion.update({
      where: { id: reward.conversionId },
      data: { status: 'approved', approvedAt: new Date() },
    });

    await postTransactionWithClient(tx, {
      transactionType: 'reward.approved',
      description: 'Pending reward moved to available',
      sourceReference: reward.id,
      lines: [
        {
          accountCode: LEDGER_ACCOUNT_CODES.PENDING_USER_REWARDS,
          debitKobo: reward.amount,
        },
        {
          accountCode: LEDGER_ACCOUNT_CODES.AVAILABLE_USER_REWARDS,
          creditKobo: reward.amount,
        },
      ],
    });

    await notifyUser({
      userId: reward.userId,
      type: 'reward',
      title: 'Reward approved',
      body: `A reward of ${(reward.amount / 100).toFixed(2)} NGN has been added to your available balance.`,
    });

    await tx.auditLog.create({
      data: {
        actorUserId: adminUserId,
        action: 'reward.approved',
        affectedRecord: reward.id,
        metadata: { amount: reward.amount },
      },
    });
  });
}

export async function reverseReward(
  rewardRecordId: string,
  reason: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const reward = await tx.rewardRecord.findUnique({
      where: { id: rewardRecordId },
    });
    if (!reward) throw new Error('Reward record not found');
    if (reward.rewardStatus === 'withdrawn' || reward.rewardStatus === 'reversed') {
      throw new Error(`Cannot reverse reward in status ${reward.rewardStatus}`);
    }

    const originalStatus = reward.rewardStatus;

    await tx.rewardRecord.update({
      where: { id: reward.id },
      data: { rewardStatus: 'reversed' },
    });

    await tx.conversion.update({
      where: { id: reward.conversionId },
      data: { status: 'reversed', reversedAt: new Date() },
    });

    if (originalStatus === 'available' || originalStatus === 'reserved') {
      await postTransactionWithClient(tx, {
        transactionType: 'reward.reversed',
        description: `Reward reversed: ${reason}`,
        sourceReference: reward.id,
        lines: [
          {
            accountCode: LEDGER_ACCOUNT_CODES.AVAILABLE_USER_REWARDS,
            debitKobo: reward.amount,
          },
          {
            accountCode: LEDGER_ACCOUNT_CODES.PLATFORM_OPERATING_REVENUE,
            creditKobo: reward.amount,
          },
        ],
      });
    } else if (originalStatus === 'pending') {
      await postTransactionWithClient(tx, {
        transactionType: 'reward.pending_reversed',
        description: `Pending reward reversed: ${reason}`,
        sourceReference: reward.id,
        lines: [
          {
            accountCode: LEDGER_ACCOUNT_CODES.PENDING_USER_REWARDS,
            debitKobo: reward.amount,
          },
          {
            accountCode: LEDGER_ACCOUNT_CODES.PLATFORM_OPERATING_REVENUE,
            creditKobo: reward.amount,
          },
        ],
      });
    }

    await notifyUser({
      userId: reward.userId,
      type: 'reward',
      title: 'Reward reversed',
      body: `A reward was reversed. Reason: ${reason}`,
    });

    await tx.auditLog.create({
      data: {
        action: 'reward.reversed',
        affectedRecord: reward.id,
        reason,
        metadata: { amount: reward.amount, originalStatus },
      },
    });
  });
}