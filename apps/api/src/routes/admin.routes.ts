import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole, requireAdminRole } from '../middleware/auth';
import { paginationSchema } from '@syncexc/shared';
import { prisma } from '../db/prisma';
import { listConversionsForAdmin } from '../services/conversion.service';
import { approveReward, reverseReward } from '../services/reward.service';
import {
  listWithdrawalsForAdmin,
  processWithdrawalPayout,
} from '../services/withdrawal.service';
import {
  adminListCampaigns,
  adminReviewCampaign,
} from '../services/campaign.service';
import { listRiskEvents } from '../services/fraud.service';
import { getAccountBalances, getGlobalTrialBalance } from '../services/ledger.service';
import type { AdminOverviewMetrics } from '@syncexc/shared';
import { config } from '../config';
import {
  ensureOfferwallMeIntegration,
  getOfferwallMeAvailability,
  setOfferwallMeEnabled,
} from '../services/offerwall-me.service';
import {
  confirmOfferwallCompliance,
  listOfferwallCampaigns,
  reevaluateOfferwallCampaign,
  reviewOfferwallCampaign,
  suspendOfferwallCampaign,
} from '../services/offerwall-me-eligibility.service';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      totalUsers,
      activeUsers,
      newRegistrationsToday,
      memberships,
      totalTaskAttempts,
      conversions,
      rewardAggregate,
      withdrawals,
      payoutAggregate,
      campaigns,
      fundingAggregate,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { accountStatus: 'active' } }),
      prisma.user.count({ where: { createdAt: { gte: startOfDay } } }),
      prisma.userMembership.findMany({
        where: { status: 'active' },
        include: { membershipPlan: true },
      }),
      prisma.taskAttempt.count(),
      prisma.conversion.groupBy({ by: ['status'], _count: true }),
      prisma.rewardRecord.aggregate({
        where: { rewardStatus: 'available' },
        _sum: { amount: true },
      }),
      prisma.withdrawal.count({
        where: { status: { in: ['requested', 'under_review', 'processing'] } },
      }),
      prisma.withdrawal.aggregate({
        where: { status: 'successful' },
        _sum: { amount: true },
      }),
      prisma.campaign.count({ where: { status: 'active' } }),
      prisma.campaignFunding.aggregate({
        where: { status: 'successful' },
        _sum: { amount: true },
      }),
    ]);

    const approved = conversions.find((c) => c.status === 'approved')?._count ?? 0;
    const pending = conversions.find((c) => c.status === 'reported')?._count ?? 0;
    const rejected = conversions.find((c) => c.status === 'rejected')?._count ?? 0;

    const planCounts = {
      free: 0,
      plus: 0,
      pro: 0,
    };
    for (const m of memberships) {
      const name = m.membershipPlan.name as keyof typeof planCounts;
      if (name in planCounts) planCounts[name] += 1;
    }

    const metrics: AdminOverviewMetrics = {
      totalUsers,
      activeUsers,
      newRegistrationsToday,
      freeMembers: planCounts.free,
      plusMembers: planCounts.plus,
      proMembers: planCounts.pro,
      totalTaskAttempts,
      approvedConversions: approved,
      pendingConversions: pending,
      rejectedConversions: rejected,
      totalUserRewardsKobo: rewardAggregate._sum.amount ?? 0,
      availableLiabilityKobo: rewardAggregate._sum.amount ?? 0,
      pendingWithdrawals: withdrawals,
      successfulPayoutsKobo: payoutAggregate._sum.amount ?? 0,
      activeCampaigns: campaigns,
      advertiserFundsKobo: fundingAggregate._sum.amount ?? 0,
      providerRevenueKobo: 0,
    };

    res.json({ success: true, data: metrics });
  } catch (error) {
    next(error);
  }
});

router.get('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;

    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' as const } },
            { fullName: { contains: search, mode: 'insensitive' as const } },
            { phone: { contains: search } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        include: {
          memberships: {
            where: { status: 'active' },
            take: 1,
            include: { membershipPlan: true },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        items: users.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          accountStatus: u.accountStatus,
          membershipTier: u.memberships[0]?.membershipPlan.name ?? 'free',
          createdAt: u.createdAt.toISOString(),
        })),
        page: parsed.page,
        pageSize: parsed.pageSize,
        total,
        totalPages: Math.ceil(total / parsed.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/users/:id/status',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const status = req.body?.status;
      if (!['active', 'suspended', 'closed'].includes(status)) {
        return res.status(400).json({
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Invalid status' },
        });
      }
      await prisma.user.update({ where: { id: req.params.id }, data: { accountStatus: status } });
      await prisma.auditLog.create({
        data: {
          actorUserId: req.auth!.sub,
          action: 'admin.user_status_changed',
          affectedRecord: req.params.id,
          metadata: { status },
        },
      });
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/conversions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const result = await listConversionsForAdmin({
      page: parsed.page,
      pageSize: parsed.pageSize,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      providerId: typeof req.query.providerId === 'string' ? req.query.providerId : undefined,
    });
    res.json({
      success: true,
      data: {
        items: result.items,
        page: parsed.page,
        pageSize: parsed.pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / parsed.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/rewards/:id/approve',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await approveReward(req.params.id, req.auth!.sub);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/rewards/:id/reverse',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reason = (req.body?.reason as string) ?? 'Administrator reversal';
      await reverseReward(req.params.id, reason);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/withdrawals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const result = await listWithdrawalsForAdmin({
      page: parsed.page,
      pageSize: parsed.pageSize,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.json({
      success: true,
      data: {
        items: result.items,
        page: parsed.page,
        pageSize: parsed.pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / parsed.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/withdrawals/:id/process',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await processWithdrawalPayout(req.params.id, req.auth!.sub);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/campaigns', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const result = await adminListCampaigns({
      page: parsed.page,
      pageSize: parsed.pageSize,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.json({
      success: true,
      data: {
        items: result.items,
        page: parsed.page,
        pageSize: parsed.pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / parsed.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/campaigns/:id/review',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const decision = req.body?.decision;
      if (!['approve', 'reject'].includes(decision)) {
        return res.status(400).json({
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Invalid decision' },
        });
      }
      await adminReviewCampaign({
        campaignId: req.params.id,
        adminUserId: req.auth!.sub,
        decision,
        reason: req.body?.reason,
      });
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/ledger/balances', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const balances = await getAccountBalances();
    const trial = await getGlobalTrialBalance();
    res.json({ success: true, data: { balances, trial } });
  } catch (error) {
    next(error);
  }
});

router.get('/risk-events', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const result = await listRiskEvents({
      page: parsed.page,
      pageSize: parsed.pageSize,
      severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
    });
    res.json({
      success: true,
      data: {
        items: result.items,
        page: parsed.page,
        pageSize: parsed.pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / parsed.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/providers', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const providers = await prisma.provider.findMany({
      orderBy: { name: 'asc' },
    });
    res.json({
      success: true,
      data: providers.map((p) => ({
        id: p.id,
        name: p.name,
        providerType: p.providerType,
        integrationType: p.integrationType,
        status: p.status,
        supportedCountries: p.supportedCountries,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/providers/:id/status',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const status = req.body?.status;
      if (!['active', 'inactive', 'error'].includes(status)) {
        return res.status(400).json({
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Invalid provider status' },
        });
      }
      await prisma.provider.update({ where: { id: req.params.id }, data: { status } });
      await prisma.auditLog.create({
        data: {
          actorUserId: req.auth!.sub,
          action: 'admin.provider_status_changed',
          affectedRecord: req.params.id,
          metadata: { status },
        },
      });
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/providers/offerwall-me/diagnostics', requireAdminRole('provider_manager', 'operations_admin', 'super_admin'), async (_req, res, next) => {
  try {
    const [health, integration, statusCounts, callbacks, pendingSubmissions, payout, rewardLiabilities, campaigns, latestCallback] = await Promise.all([
      getOfferwallMeAvailability(),
      ensureOfferwallMeIntegration(),
      prisma.offerwallMeTransaction.groupBy({ by: ['status'], _count: true, _sum: { rewardAmountKobo: true } }),
      prisma.providerCallback.groupBy({ by: ['processingStatus', 'signatureStatus'], where: { provider: { name: 'offerwall-me' } }, _count: true }),
      prisma.offerwallMeSubmission.count({ where: { approvalStatus: 'pending' } }),
      prisma.offerwallMeTransaction.aggregate({ where: { status: 'approved' }, _sum: { payoutUsd: true } }),
      prisma.rewardRecord.groupBy({
        by: ['rewardStatus'],
        where: { conversion: { provider: { name: 'offerwall-me' } } },
        _sum: { amount: true },
      }),
      prisma.offerwallMeCampaign.groupBy({ by: ['campaignType'], where: { active: true }, _count: true }),
      prisma.providerCallback.findFirst({ where: { provider: { name: 'offerwall-me' } }, orderBy: { receivedAt: 'desc' }, select: { receivedAt: true } }),
    ]);
    res.json({
      success: true,
      data: {
        ...health,
        envEnabled: config.offerwallMe.enabled,
        enabled: integration.available,
        modules: campaigns.map((item) => ({ type: item.campaignType, count: item._count })),
        transactions: statusCounts.map((item) => ({ status: item.status, count: item._count, rewardKobo: item._sum.rewardAmountKobo ?? 0 })),
        callbacks,
        pendingSubmissions,
        latestPostbackAt: latestCallback?.receivedAt.toISOString() ?? null,
        providerPayoutUsd: payout._sum.payoutUsd?.toString() ?? '0',
        rewardLiabilities: rewardLiabilities.map((item) => ({ status: item.rewardStatus, amountKobo: item._sum.amount ?? 0 })),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/providers/offerwall-me/offers', requireAdminRole('provider_manager', 'operations_admin', 'super_admin'), async (req, res, next) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const result = await listOfferwallCampaigns({ status, page: parsed.page, pageSize: parsed.pageSize });
    res.json({
      success: true,
      data: {
        items: result.items.map((item) => ({
          id: item.id,
          campaignType: item.campaignType,
          providerCampaignId: item.providerCampaignId,
          eligibilityStatus: item.eligibilityStatus,
          eligibilityReasons: item.eligibilityReasons,
          metadata: item.metadata,
          providerRewardAmount: item.providerRewardAmount?.toString() ?? null,
          providerRewardCurrency: item.providerRewardCurrency,
          rewardAmountKobo: item.rewardAmountKobo,
          userRewardAmountKobo: item.userRewardAmountKobo,
          payoutUsd: item.payoutUsd?.toString() ?? null,
          countryEligibility: item.countryEligibility,
          destinationHost: item.destinationHost,
          nigeriaConfirmed: item.nigeriaConfirmed,
          incentivizedConfirmed: item.incentivizedConfirmed,
          currencyConfirmed: item.currencyConfirmed,
          decisionBy: item.decisionBy,
          decisionAt: item.decisionAt?.toISOString() ?? null,
          manualDecisionReason: item.manualDecisionReason,
          suspendedAt: item.suspendedAt?.toISOString() ?? null,
          suspensionReason: item.suspensionReason,
          active: item.active,
          lastSynchronizedAt: item.lastSynchronizedAt.toISOString(),
          eligibilityReviews: item.eligibilityReviews,
        })),
        page: parsed.page,
        pageSize: parsed.pageSize,
        total: result.total,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/providers/offerwall-me/offers/:id/review', requireAdminRole('provider_manager', 'operations_admin', 'super_admin'), async (req, res, next) => {
  try {
    if (req.body?.decision !== 'APPROVED' && req.body?.decision !== 'REJECTED') {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'decision must be APPROVED or REJECTED' } });
    }
    const result = await reviewOfferwallCampaign({ campaignId: req.params.id, actorUserId: req.auth!.sub, decision: req.body.decision, reason: typeof req.body.reason === 'string' ? req.body.reason : '' });
    if (!result) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Offer not found' } });
    res.json({ success: true, data: { eligibilityStatus: result.eligibilityStatus } });
  } catch (error) {
    next(error);
  }
});

router.patch('/providers/offerwall-me/offers/:id/suspend', requireAdminRole('provider_manager', 'operations_admin', 'super_admin'), async (req, res, next) => {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!reason) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'A suspension reason is required' } });
    const result = await suspendOfferwallCampaign({ campaignId: req.params.id, actorUserId: req.auth!.sub, reason });
    if (!result) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Offer not found' } });
    res.json({ success: true, data: { suspendedAt: result.suspendedAt } });
  } catch (error) {
    next(error);
  }
});

router.post('/providers/offerwall-me/offers/:id/re-evaluate', requireAdminRole('provider_manager', 'operations_admin', 'super_admin'), async (req, res, next) => {
  try {
    const result = await reevaluateOfferwallCampaign({ campaignId: req.params.id, actorUserId: req.auth!.sub, reason: typeof req.body?.reason === 'string' ? req.body.reason : '' });
    if (!result) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Offer not found' } });
    res.json({ success: true, data: { eligibilityStatus: result.eligibilityStatus } });
  } catch (error) {
    next(error);
  }
});

router.patch('/providers/offerwall-me/compliance', requireAdminRole('provider_manager', 'super_admin'), async (req, res, next) => {
  try {
    const result = await confirmOfferwallCompliance({
      actorUserId: req.auth!.sub,
      currencyConfirmed: req.body?.currencyConfirmed === true,
      currencyEvidence: typeof req.body?.currencyEvidence === 'string' ? req.body.currencyEvidence : '',
      incentivizedConfirmed: req.body?.incentivizedConfirmed === true,
      incentivizedEvidence: typeof req.body?.incentivizedEvidence === 'string' ? req.body.incentivizedEvidence : '',
    });
    res.json({ success: true, data: { placementCurrency: result.placementCurrency, currencyConfirmedAt: result.currencyConfirmedAt, incentivizedTrafficConfirmedAt: result.incentivizedTrafficConfirmedAt } });
  } catch (error) {
    next(error);
  }
});

router.patch('/providers/offerwall-me/enabled', requireAdminRole('provider_manager', 'super_admin'), async (req, res, next) => {
  try {
    if (typeof req.body?.enabled !== 'boolean') {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'enabled must be a boolean' } });
    }
    const result = await setOfferwallMeEnabled(req.body.enabled, req.auth!.sub);
    if (req.body.enabled && !result.enabled) {
      return res.status(409).json({ success: false, error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Set OFFERWALL_ME_ENABLED=true and all credentials before enabling the provider' } });
    }
    res.json({ success: true, data: { enabled: result.enabled } });
  } catch (error) {
    next(error);
  }
});

router.get('/providers/offerwall-me/transactions', requireAdminRole('provider_manager', 'finance_admin', 'operations_admin', 'super_admin'), async (req, res, next) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const where = search
      ? { OR: [
          { providerTransactionId: { contains: search, mode: 'insensitive' as const } },
          { offerName: { contains: search, mode: 'insensitive' as const } },
          { userId: { contains: search, mode: 'insensitive' as const } },
          { user: { email: { contains: search, mode: 'insensitive' as const } } },
        ] }
      : {};
    const [items, total] = await Promise.all([
      prisma.offerwallMeTransaction.findMany({
        where,
        include: { user: { select: { id: true, email: true } } },
        orderBy: { receivedAt: 'desc' },
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
      }),
      prisma.offerwallMeTransaction.count({ where }),
    ]);
    res.json({
      success: true,
      data: {
        items: items.map((item) => ({
          id: item.id,
          transactionId: item.providerTransactionId,
          userId: item.userId,
          userEmail: item.user.email,
          offerName: item.offerName,
          offerType: item.offerType,
          rewardKobo: item.rewardAmountKobo,
          rewardCurrency: item.rewardName,
          payoutUsd: item.payoutUsd?.toString() ?? null,
          status: item.status,
          receivedAt: item.receivedAt.toISOString(),
          processedAt: item.processedAt?.toISOString() ?? null,
          reversedAt: item.reversedAt?.toISOString() ?? null,
        })),
        page: parsed.page,
        pageSize: parsed.pageSize,
        total,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/providers/offerwall-me/events', requireAdminRole('provider_manager', 'operations_admin', 'super_admin'), async (req, res, next) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const [items, total] = await Promise.all([
      prisma.providerCallback.findMany({
        where: { provider: { name: 'offerwall-me' } },
        orderBy: { receivedAt: 'desc' },
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        select: {
          id: true,
          externalTransactionId: true,
          trackingReference: true,
          offerType: true,
          signatureStatus: true,
          processingStatus: true,
          errorReason: true,
          callbackPayload: true,
          receivedAt: true,
          processedAt: true,
        },
      }),
      prisma.providerCallback.count({ where: { provider: { name: 'offerwall-me' } } }),
    ]);
    res.json({ success: true, data: { items, page: parsed.page, pageSize: parsed.pageSize, total } });
  } catch (error) {
    next(error);
  }
});

router.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        include: { actor: { select: { email: true } } },
      }),
      prisma.auditLog.count(),
    ]);
    res.json({
      success: true,
      data: {
        items: logs.map((l) => ({
          id: l.id,
          actorEmail: l.actor?.email ?? null,
          action: l.action,
          affectedRecord: l.affectedRecord,
          metadata: l.metadata,
          reason: l.reason,
          createdAt: l.createdAt.toISOString(),
        })),
        page: parsed.page,
        pageSize: parsed.pageSize,
        total,
        totalPages: Math.ceil(total / parsed.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;