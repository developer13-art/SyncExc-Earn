import { prisma } from '../db/prisma';
import { LEDGER_ACCOUNT_CODES } from '@syncexc/shared';
import type { WalletSummary, WalletTransaction } from '@syncexc/shared';

export async function getWalletSummary(userId: string): Promise<WalletSummary> {
  const rewards = await prisma.rewardRecord.findMany({
    where: { userId },
    select: { amount: true, rewardStatus: true },
  });

  let pending = 0;
  let available = 0;
  let reserved = 0;
  let withdrawn = 0;
  let reversed = 0;
  let lifetimeApproved = 0;

  for (const r of rewards) {
    switch (r.rewardStatus) {
      case 'pending':
        pending += r.amount;
        break;
      case 'available':
        available += r.amount;
        lifetimeApproved += r.amount;
        break;
      case 'reserved':
        reserved += r.amount;
        lifetimeApproved += r.amount;
        break;
      case 'withdrawn':
        withdrawn += r.amount;
        lifetimeApproved += r.amount;
        break;
      case 'reversed':
        reversed += r.amount;
        break;
      default:
        break;
    }
  }

  return {
    pendingKobo: pending,
    availableKobo: available,
    reservedKobo: reserved,
    withdrawnKobo: withdrawn,
    reversedKobo: reversed,
    lifetimeApprovedKobo: lifetimeApproved,
    currency: 'NGN',
  };
}

export async function getWalletTransactions(userId: string): Promise<WalletTransaction[]> {
  const rewards = await prisma.rewardRecord.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      conversion: {
        include: {
          provider: true,
          taskAttempt: { include: { task: true } },
          offerwallMeTransaction: true,
        },
      },
    },
  });

  return rewards.map((r) => ({
    id: r.id,
    reference: r.conversion.externalTransactionId,
    type: 'reward',
    description:
      r.conversion.taskAttempt?.task.title ??
      r.conversion.offerwallMeTransaction?.offerName ??
      `${r.conversion.provider.name} reward`,
    amountKobo: r.amount,
    direction: 'credit',
    status: r.rewardStatus as WalletTransaction['status'],
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getAvailableBalanceKobo(userId: string): Promise<number> {
  const aggregate = await prisma.rewardRecord.aggregate({
    where: { userId, rewardStatus: 'available' },
    _sum: { amount: true },
  });
  return aggregate._sum.amount ?? 0;
}

export async function getReservedBalanceKobo(userId: string): Promise<number> {
  const aggregate = await prisma.rewardRecord.aggregate({
    where: { userId, rewardStatus: 'reserved' },
    _sum: { amount: true },
  });
  return aggregate._sum.amount ?? 0;
}

export async function getLedgerLiabilityAccountCode(): Promise<string> {
  return LEDGER_ACCOUNT_CODES.AVAILABLE_USER_REWARDS;
}