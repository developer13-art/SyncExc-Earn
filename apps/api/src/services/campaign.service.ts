import { prisma } from '../db/prisma';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../middleware/errorHandler';
import type { CreateCampaignInput, CampaignSummary } from '@syncexc/shared';
import { campaignFundingReference } from '../lib/helpers';
import { paystack } from '../lib/paystack';
import { LEDGER_ACCOUNT_CODES } from '@syncexc/shared';
import { postTransaction } from './ledger.service';
import { recordAudit } from './audit.service';
import { config } from '../config';

export async function createCampaign(
  advertiserId: string,
  input: CreateCampaignInput
): Promise<CampaignSummary> {
  if (input.advertiserCostKobo < input.rewardKobo) {
    throw new BadRequestError('Advertiser cost cannot be less than reward');
  }
  if (input.budgetKobo < input.advertiserCostKobo) {
    throw new BadRequestError('Budget must cover at least one advertiser cost');
  }

  const campaign = await prisma.campaign.create({
    data: {
      advertiserId,
      title: input.title,
      description: input.description,
      requirements: input.requirements ?? undefined,
      targetConfiguration: input.targetConfiguration ?? undefined,
      rewardAmount: input.rewardKobo,
      advertiserCost: input.advertiserCostKobo,
      budget: input.budgetKobo,
      status: 'pending_review',
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
    },
  });

  await recordAudit({
    action: 'campaign.created',
    affectedRecord: campaign.id,
    metadata: { advertiserId, budgetKobo: campaign.budget },
  });

  return mapCampaign(campaign, 0, 0);
}

export async function listAdvertiserCampaigns(
  advertiserId: string
): Promise<CampaignSummary[]> {
  const campaigns = await prisma.campaign.findMany({
    where: { advertiserId },
    orderBy: { createdAt: 'desc' },
  });

  const results: CampaignSummary[] = [];
  for (const c of campaigns) {
    const approved = await prisma.conversion.count({
      where: {
        status: 'approved',
        taskAttempt: { task: { campaignId: c.id } },
      },
    });
    results.push(mapCampaign(c, c.spentAmount, approved));
  }
  return results;
}

export async function getCampaignById(
  advertiserId: string,
  campaignId: string
): Promise<CampaignSummary> {
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) throw new NotFoundError('Campaign not found');
  if (campaign.advertiserId !== advertiserId) {
    throw new ForbiddenError('Campaign does not belong to you');
  }
  const approved = await prisma.conversion.count({
    where: {
      status: 'approved',
      taskAttempt: { task: { campaignId: campaign.id } },
    },
  });
  return mapCampaign(campaign, campaign.spentAmount, approved);
}

function mapCampaign(
  c: any,
  spentKobo: number,
  approvedConversions: number
): CampaignSummary {
  return {
    id: c.id,
    title: c.title,
    status: c.status,
    rewardKobo: c.rewardAmount,
    advertiserCostKobo: c.advertiserCost,
    budgetKobo: c.budget,
    spentKobo,
    remainingKobo: c.budget - spentKobo,
    startsAt: c.startsAt ? c.startsAt.toISOString() : null,
    endsAt: c.endsAt ? c.endsAt.toISOString() : null,
    conversionsApproved: approvedConversions,
  };
}

export async function initializeCampaignFunding(input: {
  advertiserId: string;
  campaignId: string;
  amountKobo: number;
  email: string;
}): Promise<{ authorizationUrl: string; reference: string }> {
  const campaign = await prisma.campaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign) throw new NotFoundError('Campaign not found');
  if (campaign.advertiserId !== input.advertiserId) {
    throw new ForbiddenError('Campaign does not belong to you');
  }

  const reference = campaignFundingReference();

  await prisma.campaignFunding.create({
    data: {
      advertiserId: input.advertiserId,
      campaignId: input.campaignId,
      paymentReference: reference,
      amount: input.amountKobo,
      status: 'pending',
    },
  });

  const init = await paystack.initializeTransaction({
    email: input.email,
    amountKobo: input.amountKobo,
    reference,
    callbackUrl: `${config.webOrigin}/advertiser/campaigns/${campaign.id}?funded=${reference}`,
    metadata: {
      type: 'campaign_funding',
      campaignId: campaign.id,
      advertiserId: input.advertiserId,
    },
  });

  await prisma.campaignFunding.update({
    where: { paymentReference: reference },
    data: { paystackReference: init.reference },
  });

  return { authorizationUrl: init.authorization_url, reference };
}

export async function verifyCampaignFunding(reference: string): Promise<void> {
  const funding = await prisma.campaignFunding.findUnique({
    where: { paymentReference: reference },
  });
  if (!funding) throw new NotFoundError('Funding not found');
  if (funding.status === 'successful') return;

  const verified = await paystack.verifyTransaction(reference);
  if (!verified.status || verified.amount !== funding.amount) {
    await prisma.campaignFunding.update({
      where: { id: funding.id },
      data: { status: 'failed' },
    });
    throw new BadRequestError('Funding verification failed');
  }

  await prisma.$transaction(async (tx) => {
    await tx.campaignFunding.update({
      where: { id: funding.id },
      data: { status: 'successful', paystackReference: verified.reference },
    });

    await tx.campaign.update({
      where: { id: funding.campaignId },
      data: { budget: { increment: funding.amount } },
    });
  });

  await postTransaction({
    transactionType: 'campaign.funded',
    description: 'Advertiser campaign funded',
    sourceReference: reference,
    lines: [
      {
        accountCode: LEDGER_ACCOUNT_CODES.ADVERTISER_FUNDS,
        debitKobo: funding.amount,
      },
      {
        accountCode: LEDGER_ACCOUNT_CODES.ADVERTISER_FUNDS,
        creditKobo: funding.amount,
      },
    ],
  });

  await recordAudit({
    action: 'campaign.funded',
    affectedRecord: funding.campaignId,
    metadata: { amountKobo: funding.amount, reference },
  });
}

export async function adminListCampaigns(input: {
  page: number;
  pageSize: number;
  status?: string;
}): Promise<{ items: any[]; total: number }> {
  const where: Record<string, unknown> = {};
  if (input.status) where.status = input.status;

  const [campaigns, total] = await Promise.all([
    prisma.campaign.findMany({
      where,
      include: { advertiser: true },
      orderBy: { createdAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
    }),
    prisma.campaign.count({ where }),
  ]);

  return {
    items: campaigns.map((c) => ({
      id: c.id,
      title: c.title,
      advertiserName: c.advertiser.businessName,
      budgetKobo: c.budget,
      spentKobo: c.spentAmount,
      status: c.status,
      rewardKobo: c.rewardAmount,
      advertiserCostKobo: c.advertiserCost,
      createdAt: c.createdAt.toISOString(),
    })),
    total,
  };
}

export async function adminReviewCampaign(input: {
  campaignId: string;
  adminUserId: string;
  decision: 'approve' | 'reject';
  reason?: string;
}): Promise<void> {
  const campaign = await prisma.campaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign) throw new NotFoundError('Campaign not found');

  if (input.decision === 'approve') {
    if (campaign.budget <= 0) {
      throw new BadRequestError('Campaign must be funded before approval');
    }
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { status: 'active' },
    });
  } else {
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { status: 'rejected' },
    });
  }

  await recordAudit({
    actorUserId: input.adminUserId,
    action: `campaign.${input.decision}d`,
    affectedRecord: campaign.id,
    reason: input.reason,
  });
}