import { prisma } from '../db/prisma';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../middleware/errorHandler';
import { hashPassword, verifyPassword } from '../lib/password';
import { signAccessToken } from '../lib/jwt';
import type { RegisterAdvertiserInput, AdvertiserDashboardSummary } from '@syncexc/shared';
import { recordAudit } from './audit.service';

export async function registerAdvertiser(
  input: RegisterAdvertiserInput & { password: string }
): Promise<{ accessToken: string; advertiserId: string }> {
  const existing = await prisma.advertiser.findUnique({ where: { email: input.email } });
  if (existing) throw new ConflictError('Advertiser with this email already exists');

  const passwordHash = await hashPassword(input.password);

  const advertiser = await prisma.advertiser.create({
    data: {
      businessName: input.businessName,
      contactPerson: input.contactPerson,
      email: input.email,
      phone: input.phone,
      website: input.website,
      passwordHash,
      verificationStatus: 'pending',
    },
  });

  await recordAudit({
    action: 'advertiser.registered',
    affectedRecord: advertiser.id,
    metadata: { email: advertiser.email },
  });

  const access = signAccessToken({
    sub: advertiser.id,
    email: advertiser.email,
    role: 'advertiser',
  });

  return { accessToken: access.token, advertiserId: advertiser.id };
}

export async function loginAdvertiser(input: {
  email: string;
  password: string;
}): Promise<{ accessToken: string; advertiserId: string }> {
  const advertiser = await prisma.advertiser.findUnique({ where: { email: input.email } });
  if (!advertiser) throw new UnauthorizedError('Invalid credentials');
  if (advertiser.status !== 'active') throw new UnauthorizedError('Account is not active');

  const ok = await verifyPassword(input.password, advertiser.passwordHash);
  if (!ok) throw new UnauthorizedError('Invalid credentials');

  const access = signAccessToken({
    sub: advertiser.id,
    email: advertiser.email,
    role: 'advertiser',
  });

  return { accessToken: access.token, advertiserId: advertiser.id };
}

export async function getAdvertiserDashboard(
  advertiserId: string
): Promise<AdvertiserDashboardSummary> {
  const [advertiser, campaigns, conversions] = await Promise.all([
    prisma.advertiser.findUnique({ where: { id: advertiserId } }),
    prisma.campaign.findMany({ where: { advertiserId } }),
    prisma.campaignFunding.aggregate({
      where: { advertiserId, status: 'successful' },
      _sum: { amount: true },
    }),
  ]);

  if (!advertiser) throw new NotFoundError('Advertiser not found');

  const activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
  const completedCampaigns = campaigns.filter((c) => c.status === 'completed').length;

  const campaignIds = campaigns.map((c) => c.id);
  let totalConversions = 0;
  let pendingConversions = 0;
  let approvedConversions = 0;
  let rejectedConversions = 0;

  if (campaignIds.length > 0) {
    const attempts = await prisma.taskAttempt.findMany({
      where: { task: { campaignId: { in: campaignIds } } },
      include: { conversion: true },
    });
    totalConversions = attempts.length;
    pendingConversions = attempts.filter(
      (a) => !a.conversion || a.conversion.status === 'reported'
    ).length;
    approvedConversions = attempts.filter(
      (a) => a.conversion?.status === 'approved'
    ).length;
    rejectedConversions = attempts.filter(
      (a) => a.conversion?.status === 'rejected'
    ).length;
  }

  const totalSpent = campaigns.reduce((sum, c) => sum + c.spentAmount, 0);

  return {
    totalFundedKobo: conversions._sum.amount ?? 0,
    totalSpentKobo: totalSpent,
    activeCampaigns,
    completedCampaigns,
    totalConversions,
    pendingConversions,
    approvedConversions,
    rejectedConversions,
  };
}

export async function getAdvertiserById(advertiserId: string) {
  const advertiser = await prisma.advertiser.findUnique({ where: { id: advertiserId } });
  if (!advertiser) throw new NotFoundError('Advertiser not found');
  return {
    id: advertiser.id,
    businessName: advertiser.businessName,
    contactPerson: advertiser.contactPerson,
    email: advertiser.email,
    phone: advertiser.phone,
    website: advertiser.website,
    verificationStatus: advertiser.verificationStatus,
    status: advertiser.status,
  };
}