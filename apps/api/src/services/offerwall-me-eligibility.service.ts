import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { OfferwallInventoryItem, OfferwallInventoryType } from '../providers/offerwall-me.client';
import {
  applyManualOfferDecision,
  classifyOfferwallOffer,
  OfferEligibilityResult,
} from '../providers/offerwall-me.eligibility';
import { prisma } from '../db/prisma';
import { config } from '../config';

function destinationSummary(value: unknown): { host: string | null; url: string | null } {
  if (typeof value !== 'string') return { host: null, url: null };
  try {
    const parsed = new URL(value);
    return { host: parsed.hostname.toLowerCase(), url: `${parsed.origin}${parsed.pathname}` };
  } catch {
    return { host: null, url: null };
  }
}

function safeProviderMetadata(item: OfferwallInventoryItem): Prisma.InputJsonObject {
  const blocked = new Set(['url', 'shortlink', 'token', 'bearer_token', 'secret', 'secret_key', 'signature', 'identitysignature', 'api_key']);
  const output: Record<string, Prisma.InputJsonValue> = {};
  for (const [key, value] of Object.entries(item)) {
    if (blocked.has(key.toLowerCase())) continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') output[key] = value;
    else if (Array.isArray(value)) output[key] = value.filter((entry) => ['string', 'number', 'boolean'].includes(typeof entry)) as Prisma.InputJsonValue;
    else if (value && typeof value === 'object') output[key] = JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  }
  const summary = destinationSummary(item.url);
  if (summary.url) output.destinationUrlSummary = summary.url;
  return output;
}

function countryEligibility(item: OfferwallInventoryItem): string[] {
  for (const key of ['countries', 'countryEligibility', 'country_eligibility', 'country']) {
    const value = item[key];
    if (Array.isArray(value)) {
      const countries = value.filter((country): country is string => typeof country === 'string')
        .map((country) => country.trim().toUpperCase())
        .filter(Boolean);
      if (countries.length > 0) return countries;
    }
    if (typeof value === 'string' && value.trim()) {
      return value.split(',').map((country) => country.trim().toUpperCase()).filter(Boolean);
    }
  }
  return [];
}

function metadataForClassification(metadata: Prisma.JsonValue): Record<string, unknown> {
  const value = metadata && typeof metadata === 'object' && !Array.isArray(metadata)
    ? metadata as Record<string, unknown>
    : {};
  return { ...value, url: value.destinationUrlSummary };
}

function providerReward(item: OfferwallInventoryItem): { amount: Prisma.Decimal | null; currency: string | null; amountKobo: number | null } {
  const raw = item.reward;
  const text = typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '';
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return { amount: null, currency: null, amountKobo: null };
  const [whole, fraction = ''] = text.split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (cents <= 0n || cents > BigInt(Number.MAX_SAFE_INTEGER)) return { amount: null, currency: null, amountKobo: null };
  const currencyValue = item.reward_currency ?? item.currency ?? item.reward_name ?? config.offerwallMe.defaultCurrency;
  const currency = typeof currencyValue === 'string' && currencyValue.trim() ? currencyValue.trim().toUpperCase() : null;
  return { amount: new Prisma.Decimal(text), currency, amountKobo: Number(cents) };
}

function userRewardKobo(providerRewardKobo: number | null): number | null {
  if (providerRewardKobo === null) return null;
  return Number((BigInt(providerRewardKobo) * 70n) / 100n);
}

function optionsFor(integration: {
  placementCurrency: string;
  currencyConfirmedAt: Date | null;
  incentivizedTrafficConfirmedAt: Date | null;
  highRewardReviewThresholdKobo: number;
}) {
  return {
    placementCurrency: integration.placementCurrency,
    currencyConfirmed: Boolean(integration.currencyConfirmedAt) && integration.placementCurrency === config.offerwallMe.defaultCurrency,
    incentivizedTrafficConfirmed: Boolean(integration.incentivizedTrafficConfirmedAt),
    highRewardReviewThresholdKobo: integration.highRewardReviewThresholdKobo,
  };
}

function dataHash(metadata: Prisma.InputJsonObject, options: ReturnType<typeof optionsFor>): string {
  const canonical = JSON.stringify({ metadata, options });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function offerCampaignId(item: OfferwallInventoryItem): string {
  const candidates = [item.id, item.provider_campaign_id];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    if (typeof candidate === 'number' && Number.isFinite(candidate)) return String(candidate);
  }
  return `unidentified-${crypto.createHash('sha256').update(JSON.stringify(item)).digest('hex').slice(0, 40)}`;
}

function classificationReason(result: OfferEligibilityResult): string {
  return result.reasons.length ? result.reasons.join(', ') : 'automatic_policy_classification';
}

async function writeHistory(input: {
  campaignId: string;
  actorUserId?: string | null;
  action: string;
  fromStatus?: string | null;
  toStatus: string;
  reason: string;
}) {
  await prisma.offerwallMeEligibilityReview.create({
    data: {
      campaignId: input.campaignId,
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      fromStatus: input.fromStatus ?? null,
      toStatus: input.toStatus,
      reason: input.reason,
    },
  });
}

export async function synchronizeOfferwallCampaigns(type: OfferwallInventoryType, items: OfferwallInventoryItem[]) {
  const integration = await prisma.offerwallMeIntegration.findUnique({ where: { id: 'offerwall-me' } });
  if (!integration) throw new Error('Offerwall.me integration configuration is missing');
  const options = optionsFor(integration);
  const seenIds: string[] = [];
  const campaigns = [];

  for (const item of items) {
    const providerCampaignId = offerCampaignId(item);
    seenIds.push(providerCampaignId);
    const metadata = safeProviderMetadata(item);
    const hash = dataHash(metadata, options);
    const classification = classifyOfferwallOffer(item, options);
    const reward = providerReward(item);
    const summary = destinationSummary(item.url);
    const existing = await prisma.offerwallMeCampaign.findUnique({
      where: { campaignType_providerCampaignId: { campaignType: type, providerCampaignId } },
    });

    if (existing?.eligibilityDataHash === hash) {
      campaigns.push(await prisma.offerwallMeCampaign.update({
        where: { id: existing.id },
        data: {
          metadata,
          providerRewardAmount: reward.amount,
          providerRewardCurrency: reward.currency,
          rewardAmountKobo: reward.amountKobo,
          userRewardAmountKobo: userRewardKobo(reward.amountKobo),
          currency: reward.currency ?? integration.placementCurrency,
          payoutUsd: typeof item.payout === 'string' || typeof item.payout === 'number'
            ? new Prisma.Decimal(String(item.payout))
            : null,
          countryEligibility: countryEligibility(item),
          destinationHost: summary.host,
          active: true,
          lastSynchronizedAt: new Date(),
        },
      }));
      continue;
    }

    const campaign = await prisma.offerwallMeCampaign.upsert({
      where: { campaignType_providerCampaignId: { campaignType: type, providerCampaignId } },
      create: {
        campaignType: type,
        providerCampaignId,
        metadata,
        providerRewardAmount: reward.amount,
        providerRewardCurrency: reward.currency,
        rewardAmountKobo: reward.amountKobo,
        userRewardAmountKobo: userRewardKobo(reward.amountKobo),
        currency: reward.currency ?? integration.placementCurrency,
        payoutUsd: typeof item.payout === 'string' || typeof item.payout === 'number'
          ? new Prisma.Decimal(String(item.payout))
          : null,
        countryEligibility: countryEligibility(item),
        destinationHost: summary.host,
        eligibilityStatus: classification.status,
        eligibilityReasons: classification.reasons,
        eligibilityDataHash: hash,
        nigeriaConfirmed: classification.nigeriaConfirmed,
        incentivizedConfirmed: classification.incentivizedConfirmed,
        currencyConfirmed: classification.currencyConfirmed,
        active: true,
        lastSynchronizedAt: new Date(),
      },
      update: {
        metadata,
        providerRewardAmount: reward.amount,
        providerRewardCurrency: reward.currency,
        rewardAmountKobo: reward.amountKobo,
        userRewardAmountKobo: userRewardKobo(reward.amountKobo),
        currency: reward.currency ?? integration.placementCurrency,
        payoutUsd: typeof item.payout === 'string' || typeof item.payout === 'number'
          ? new Prisma.Decimal(String(item.payout))
          : null,
        countryEligibility: countryEligibility(item),
        destinationHost: summary.host,
        eligibilityStatus: classification.status,
        eligibilityReasons: classification.reasons,
        eligibilityDataHash: hash,
        nigeriaConfirmed: classification.nigeriaConfirmed,
        incentivizedConfirmed: classification.incentivizedConfirmed,
        currencyConfirmed: classification.currencyConfirmed,
        decisionByUserId: null,
        decisionAt: null,
        manualDecisionReason: null,
        suspendedAt: null,
        suspensionReason: null,
        active: true,
        lastSynchronizedAt: new Date(),
      },
    });
    await writeHistory({
      campaignId: campaign.id,
      action: existing ? 'provider_data_reclassified' : 'provider_campaign_classified',
      fromStatus: existing?.eligibilityStatus,
      toStatus: classification.status,
      reason: classificationReason(classification),
    });
    campaigns.push(campaign);
  }

  await prisma.offerwallMeCampaign.updateMany({
    where: { campaignType: type, active: true, ...(seenIds.length ? { providerCampaignId: { notIn: seenIds } } : {}) },
    data: { active: false },
  });
  return campaigns;
}

export async function listOfferwallCampaigns(input: { status?: string; page: number; pageSize: number }) {
  const where = input.status ? { eligibilityStatus: input.status } : {};
  const [items, total] = await Promise.all([
    prisma.offerwallMeCampaign.findMany({
      where,
      include: {
        decisionBy: { select: { id: true, email: true } },
        eligibilityReviews: { orderBy: { createdAt: 'desc' }, take: 10, include: { actor: { select: { id: true, email: true } } } },
      },
      orderBy: { updatedAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
    }),
    prisma.offerwallMeCampaign.count({ where }),
  ]);
  return { items, total };
}

async function classifyStoredCampaign(campaign: { id: string; metadata: Prisma.JsonValue; eligibilityStatus: string }) {
  const integration = await prisma.offerwallMeIntegration.findUnique({ where: { id: 'offerwall-me' } });
  if (!integration) throw new Error('Offerwall.me integration configuration is missing');
  const result = classifyOfferwallOffer(metadataForClassification(campaign.metadata), optionsFor(integration));
  return { integration, result };
}

export async function reviewOfferwallCampaign(input: {
  campaignId: string;
  actorUserId: string;
  decision: 'APPROVED' | 'REJECTED';
  reason: string;
}) {
  const campaign = await prisma.offerwallMeCampaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign) return null;
  const { result } = await classifyStoredCampaign(campaign);
  const decision = applyManualOfferDecision({ classification: result, decision: input.decision, reason: input.reason });
  const updated = await prisma.offerwallMeCampaign.update({
    where: { id: campaign.id },
    data: {
      eligibilityStatus: decision.status,
      eligibilityReasons: decision.reasons,
      nigeriaConfirmed: decision.nigeriaConfirmed,
      incentivizedConfirmed: decision.incentivizedConfirmed,
      currencyConfirmed: decision.currencyConfirmed,
      decisionByUserId: input.actorUserId,
      decisionAt: new Date(),
      manualDecisionReason: input.reason.trim(),
      ...(input.decision === 'APPROVED' ? { suspendedAt: null, suspensionReason: null } : {}),
    },
  });
  await writeHistory({ campaignId: campaign.id, actorUserId: input.actorUserId, action: 'manual_decision', fromStatus: campaign.eligibilityStatus, toStatus: decision.status, reason: input.reason.trim() });
  return updated;
}

export async function suspendOfferwallCampaign(input: { campaignId: string; actorUserId: string; reason: string }) {
  const campaign = await prisma.offerwallMeCampaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign) return null;
  const updated = await prisma.offerwallMeCampaign.update({
    where: { id: campaign.id },
    data: { suspendedAt: new Date(), suspensionReason: input.reason.trim() },
  });
  await writeHistory({ campaignId: campaign.id, actorUserId: input.actorUserId, action: 'suspended', fromStatus: campaign.eligibilityStatus, toStatus: 'SUSPENDED', reason: input.reason.trim() });
  return updated;
}

export async function reevaluateOfferwallCampaign(input: { campaignId: string; actorUserId: string; reason: string }) {
  const campaign = await prisma.offerwallMeCampaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign) return null;
  const { integration, result } = await classifyStoredCampaign(campaign);
  const metadata = metadataForClassification(campaign.metadata);
  const hash = dataHash(campaign.metadata as Prisma.InputJsonObject, optionsFor(integration));
  const updated = await prisma.offerwallMeCampaign.update({
    where: { id: campaign.id },
    data: {
      eligibilityStatus: result.status,
      eligibilityReasons: result.reasons,
      eligibilityDataHash: hash,
      nigeriaConfirmed: result.nigeriaConfirmed,
      incentivizedConfirmed: result.incentivizedConfirmed,
      currencyConfirmed: result.currencyConfirmed,
      decisionByUserId: null,
      decisionAt: null,
      manualDecisionReason: null,
      suspendedAt: null,
      suspensionReason: null,
    },
  });
  await writeHistory({ campaignId: campaign.id, actorUserId: input.actorUserId, action: 'manual_re_evaluation', fromStatus: campaign.eligibilityStatus, toStatus: result.status, reason: input.reason.trim() || classificationReason(result) });
  void metadata;
  return updated;
}

export async function confirmOfferwallCompliance(input: {
  actorUserId: string;
  currencyConfirmed: boolean;
  currencyEvidence: string;
  incentivizedConfirmed: boolean;
  incentivizedEvidence: string;
}) {
  if (input.currencyConfirmed && !input.currencyEvidence.trim()) throw new Error('Currency confirmation evidence is required');
  if (input.incentivizedConfirmed && !input.incentivizedEvidence.trim()) throw new Error('Incentivized traffic evidence is required');
  if (config.offerwallMe.defaultCurrency !== 'NGN') throw new Error('Offerwall.me placement currency must be NGN for NGN wallet crediting');
  const now = new Date();
  return prisma.offerwallMeIntegration.upsert({
    where: { id: 'offerwall-me' },
    create: {
      id: 'offerwall-me',
      enabled: false,
      integrationStatus: 'unconfigured',
      placementCurrency: 'NGN',
      ...(input.currencyConfirmed ? { currencyConfirmedAt: now, currencyConfirmedBy: input.actorUserId, currencyConfirmationEvidence: input.currencyEvidence.trim() } : { currencyConfirmedAt: null, currencyConfirmedBy: null, currencyConfirmationEvidence: null }),
      ...(input.incentivizedConfirmed ? { incentivizedTrafficConfirmedAt: now, incentivizedTrafficConfirmedBy: input.actorUserId, incentivizedTrafficEvidence: input.incentivizedEvidence.trim() } : { incentivizedTrafficConfirmedAt: null, incentivizedTrafficConfirmedBy: null, incentivizedTrafficEvidence: null }),
      highRewardReviewThresholdKobo: config.offerwallMe.highRewardReviewThresholdKobo,
    },
    update: {
      placementCurrency: 'NGN',
      ...(input.currencyConfirmed ? { currencyConfirmedAt: now, currencyConfirmedBy: input.actorUserId, currencyConfirmationEvidence: input.currencyEvidence.trim() } : { currencyConfirmedAt: null, currencyConfirmedBy: null, currencyConfirmationEvidence: null }),
      ...(input.incentivizedConfirmed ? { incentivizedTrafficConfirmedAt: now, incentivizedTrafficConfirmedBy: input.actorUserId, incentivizedTrafficEvidence: input.incentivizedEvidence.trim() } : { incentivizedTrafficConfirmedAt: null, incentivizedTrafficConfirmedBy: null, incentivizedTrafficEvidence: null }),
      highRewardReviewThresholdKobo: config.offerwallMe.highRewardReviewThresholdKobo,
    },
  });
}
