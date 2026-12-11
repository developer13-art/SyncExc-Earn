import { prisma } from '../db/prisma';
import { LEDGER_ACCOUNT_CODES } from '@syncexc/shared';
import type { ReferralStats, ReferralEntry } from '@syncexc/shared';
import { maskEmail } from '../lib/helpers';
import { postTransactionWithClient } from './ledger.service';
import { notifyUser } from './notification.service';
import { config } from '../config';

export async function getReferralStats(userId: string): Promise<ReferralStats> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { referralCode: true },
  });
  if (!user) throw new Error('User not found');

  const [total, qualified, pending, rewards] = await Promise.all([
    prisma.referral.count({ where: { referrerUserId: userId } }),
    prisma.referral.count({ where: { referrerUserId: userId, status: 'qualified' } }),
    prisma.referral.count({ where: { referrerUserId: userId, status: 'pending' } }),
    prisma.referralReward.aggregate({
      where: { userId, status: 'approved' },
      _sum: { amount: true },
    }),
  ]);

  return {
    totalInvited: total,
    qualified,
    pending,
    totalEarnedKobo: rewards._sum.amount ?? 0,
    referralCode: user.referralCode,
    referralLink: `${config.webOrigin}/register?ref=${user.referralCode}`,
  };
}

export async function listReferrals(userId: string): Promise<ReferralEntry[]> {
  const referrals = await prisma.referral.findMany({
    where: { referrerUserId: userId },
    include: {
      referred: { select: { email: true } },
      rewards: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return referrals.map((r) => {
    const totalReward = r.rewards.reduce((sum, rr) => sum + rr.amount, 0);
    return {
      id: r.id,
      referredEmailMasked: maskEmail(r.referred.email),
      status: r.status,
      rewardKobo: totalReward > 0 ? totalReward : null,
      createdAt: r.createdAt.toISOString(),
    };
  });
}

export async function evaluateReferralQualification(userId: string): Promise<void> {
  const referral = await prisma.referral.findUnique({
    where: { referredUserId: userId },
  });
  if (!referral || referral.status !== 'pending') return;

  const approvedConversions = await prisma.conversion.count({
    where: {
      taskAttempt: { userId },
      status: 'approved',
    },
  });

  if (approvedConversions < 1) return;

  const rewardSetting = await prisma.systemSetting.findUnique({
    where: { key: 'referral.rewardKobo' },
  });
  const amount = ((rewardSetting?.value as { amount?: number } | null)?.amount) ?? 50000;

  await prisma.$transaction(async (tx) => {
    await tx.referral.update({
      where: { id: referral.id },
      data: { status: 'qualified' },
    });

    const reward = await tx.referralReward.create({
      data: {
        referralId: referral.id,
        userId: referral.referrerUserId,
        amount,
        status: 'approved',
      },
    });

    await postTransactionWithClient(tx, {
      transactionType: 'referral.reward',
      description: 'Referral reward credited',
      sourceReference: reward.id,
      lines: [
        {
          accountCode: LEDGER_ACCOUNT_CODES.PLATFORM_OPERATING_REVENUE,
          debitKobo: amount,
        },
        {
          accountCode: LEDGER_ACCOUNT_CODES.AVAILABLE_USER_REWARDS,
          creditKobo: amount,
        },
      ],
    });
  });

  await notifyUser({
    userId: referral.referrerUserId,
    type: 'referral',
    title: 'Referral reward earned',
    body: `You earned ${(amount / 100).toFixed(2)} NGN from a referral.`,
  });
}