import { prisma } from '../db/prisma';
import { LEDGER_ACCOUNT_CODES } from '@syncexc/shared';
import type {
  MembershipPlanSummary,
  CurrentMembership,
  MembershipPaymentSummary,
  MembershipTier,
} from '@syncexc/shared';
import { postTransaction } from './ledger.service';
import { notifyUser } from './notification.service';
import { recordAudit } from './audit.service';
import { membershipPaymentReference } from '../lib/helpers';
import { paystack } from '../lib/paystack';
import { config } from '../config';
import {
  BadRequestError,
  NotFoundError,
} from '../middleware/errorHandler';

export function taskRewardLimitKobo(tier: MembershipTier): number | null {
  if (tier === 'free') return 30_000;
  if (tier === 'plus') return 100_000;
  return null;
}

export async function listPlans(): Promise<MembershipPlanSummary[]> {
  const plans = await prisma.membershipPlan.findMany({
    where: { status: 'active' },
    orderBy: { monthlyPrice: 'asc' },
  });
  return plans.map((p) => ({
    id: p.id,
    name: p.name as MembershipTier,
    monthlyPriceKobo: p.monthlyPrice,
    currency: p.currency,
    features: (p.features as Record<string, unknown>) ?? {},
  }));
}

export async function getCurrentMembership(userId: string): Promise<CurrentMembership> {
  const active = await prisma.userMembership.findFirst({
    where: { userId, status: 'active' },
    orderBy: { createdAt: 'desc' },
    include: { membershipPlan: true },
  });

  if (!active) {
    return { id: null, tier: 'free', status: 'active', startsAt: null, expiresAt: null };
  }

  return {
    id: active.id,
    tier: active.membershipPlan.name as MembershipTier,
    status: active.status,
    startsAt: active.startsAt.toISOString(),
    expiresAt: active.expiresAt ? active.expiresAt.toISOString() : null,
  };
}

export async function listPaymentHistory(
  userId: string
): Promise<MembershipPaymentSummary[]> {
  const payments = await prisma.membershipPayment.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return payments.map((p) => ({
    id: p.id,
    reference: p.paymentReference,
    amountKobo: p.amount,
    status: p.paymentStatus,
    createdAt: p.createdAt.toISOString(),
  }));
}

export async function initializeCheckout(input: {
  userId: string;
  email: string;
  planName: 'plus' | 'pro';
}): Promise<{ authorizationUrl: string; reference: string }> {
  const plan = await prisma.membershipPlan.findUnique({ where: { name: input.planName } });
  if (!plan || plan.status !== 'active') {
    throw new NotFoundError('Membership plan not available');
  }

  const reference = membershipPaymentReference();

  await prisma.membershipPayment.create({
    data: {
      userId: input.userId,
      paymentReference: reference,
      amount: plan.monthlyPrice,
      paymentStatus: 'pending',
    },
  });

  const init = await paystack.initializeTransaction({
    email: input.email,
    amountKobo: plan.monthlyPrice,
    reference,
    callbackUrl: `${config.webOrigin}/dashboard/membership?reference=${reference}`,
    metadata: {
      type: 'membership',
      planName: input.planName,
      userId: input.userId,
    },
  });

  await prisma.membershipPayment.update({
    where: { paymentReference: reference },
    data: { paystackReference: init.reference },
  });

  return { authorizationUrl: init.authorization_url, reference };
}

export async function verifyAndActivateMembership(reference: string, userId?: string): Promise<void> {
  const payment = await prisma.membershipPayment.findUnique({
    where: { paymentReference: reference },
    include: { user: true },
  });
  if (!payment) throw new NotFoundError('Payment not found');
  if (userId && payment.userId !== userId) throw new BadRequestError('Payment does not belong to this account');
  if (payment.paymentStatus === 'successful') return;

  const verified = await paystack.verifyTransaction(reference);
  if (!verified.status || verified.amount !== payment.amount) {
    await prisma.membershipPayment.update({
      where: { id: payment.id },
      data: { paymentStatus: 'failed' },
    });
    throw new BadRequestError('Payment verification failed');
  }

  const metadata = (verified.metadata ?? {}) as { planName?: string };
  let plan = metadata.planName
    ? await prisma.membershipPlan.findUnique({ where: { name: metadata.planName } })
    : null;
  if (!plan || plan.monthlyPrice !== payment.amount) {
    plan = await prisma.membershipPlan.findFirst({
      where: { status: 'active', monthlyPrice: payment.amount },
    });
  }
  if (!plan) throw new BadRequestError('Payment plan could not be determined');
  if (!plan) throw new NotFoundError('Plan not found');

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.membershipPayment.update({
      where: { id: payment.id },
      data: {
        paymentStatus: 'successful',
        providerReference: verified.reference,
      },
    });

    await tx.userMembership.updateMany({
      where: { userId: payment.userId, status: 'active' },
      data: { status: 'cancelled', cancelledAt: new Date() },
    });

    const membership = await tx.userMembership.create({
      data: {
        userId: payment.userId,
        membershipPlanId: plan.id,
        status: 'active',
        startsAt: new Date(),
        expiresAt,
      },
    });

    await tx.membershipPayment.update({
      where: { id: payment.id },
      data: { membershipId: membership.id },
    });
  });

  await postTransaction({
    transactionType: 'membership.purchase',
    description: `Membership purchase: ${plan.name}`,
    sourceReference: reference,
    lines: [
      {
        accountCode: LEDGER_ACCOUNT_CODES.ADVERTISER_FUNDS,
        debitKobo: plan.monthlyPrice,
      },
      {
        accountCode: LEDGER_ACCOUNT_CODES.MEMBERSHIP_REVENUE,
        creditKobo: plan.monthlyPrice,
      },
    ],
  });

  await notifyUser({
    userId: payment.userId,
    type: 'membership',
    title: 'Membership activated',
    body: `Your ${plan.name.toUpperCase()} membership is now active.`,
  });

  await recordAudit({
    actorUserId: payment.userId,
    action: 'membership.activated',
    affectedRecord: payment.userId,
    metadata: { planName: plan.name, amountKobo: plan.monthlyPrice },
  });
}

export async function cancelMembership(userId: string): Promise<void> {
  const active = await prisma.userMembership.findFirst({
    where: { userId, status: 'active' },
    include: { membershipPlan: true },
  });
  if (!active) throw new NotFoundError('No active membership');
  if (active.membershipPlan.name === 'free') {
    throw new BadRequestError('Free membership cannot be cancelled');
  }

  await prisma.userMembership.update({
    where: { id: active.id },
    data: { status: 'cancelled', cancelledAt: new Date() },
  });

  const freePlan = await prisma.membershipPlan.findUnique({ where: { name: 'free' } });
  if (!freePlan) throw new NotFoundError('Free plan missing');

  await prisma.userMembership.create({
    data: {
      userId,
      membershipPlanId: freePlan.id,
      status: 'active',
    },
  });

  await notifyUser({
    userId,
    type: 'membership',
    title: 'Membership cancelled',
    body: 'Your membership has been cancelled. Your earned balance is unaffected.',
  });

  await recordAudit({
    actorUserId: userId,
    action: 'membership.cancelled',
    affectedRecord: userId,
  });
}

export async function expireStaleMemberships(): Promise<number> {
  const now = new Date();
  const stale = await prisma.userMembership.findMany({
    where: {
      status: 'active',
      expiresAt: { lt: now },
    },
    include: { membershipPlan: true },
  });

  let count = 0;
  for (const membership of stale) {
    await prisma.userMembership.update({
      where: { id: membership.id },
      data: { status: 'expired' },
    });

    const freePlan = await prisma.membershipPlan.findUnique({ where: { name: 'free' } });
    if (freePlan) {
      await prisma.userMembership.create({
        data: {
          userId: membership.userId,
          membershipPlanId: freePlan.id,
          status: 'active',
        },
      });
    }

    await notifyUser({
      userId: membership.userId,
      type: 'membership',
      title: 'Membership expired',
      body: 'Your paid membership has expired. Earned balances remain available.',
    });
    count += 1;
  }
  return count;
}