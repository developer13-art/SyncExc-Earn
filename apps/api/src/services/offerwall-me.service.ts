import { Prisma } from '@prisma/client';
import crypto from 'crypto';
import { prisma } from '../db/prisma';
import { logger } from '../lib/logger';
import { LEDGER_ACCOUNT_CODES } from '@syncexc/shared';
import { postTransactionWithClient } from './ledger.service';
import { notifyUser } from './notification.service';
import { calculateRewardSplit } from './reward.service';
import { config } from '../config';
import {
  fetchOfferwallInventory,
  OfferwallInventoryItem,
  OfferwallInventoryType,
  OfferwallProviderError,
  OfferwallRequestContext,
  submitOfferwallTask,
} from '../providers/offerwall-me.client';
import { getOfferwallMeConfigurationDiagnostics, isOfferwallMeConfigured } from '../providers/offerwall-me.identity';
import { getCurrentMembership, taskRewardLimitKobo } from './membership.service';
import { offerCampaignId, synchronizeOfferwallCampaigns } from './offerwall-me-eligibility.service';

const INTEGRATION_ID = 'offerwall-me';
const INVENTORY_CACHE_TTL_MS = 90_000;
const inventoryCache = new Map<string, { expiresAt: number; items: any[] }>();
const SUPPORTED_OFFER_TYPES = new Set(['offer', 'task', 'shortlink', 'ptc']);
const DEFAULT_USER_PERCENT = 70;
const DEFAULT_PLATFORM_PERCENT = 30;

export interface OfferwallCallback {
  subId: string;
  transId: string;
  offerName: string;
  offerType: string;
  reward: string;
  rewardName: string;
  rewardValue?: string;
  payout?: string;
  userIp?: string;
  country?: string;
  status: '1' | '2';
  signature: string;
}

export function decimalToMinorUnits(value: string, digits = 2): number | null {
  const expression = new RegExp(`^-?(?:\\d+(?:\\.\\d{1,${digits}})?|\\.\\d{1,${digits}})$`);
  if (!expression.test(value)) return null;
  const negative = value.startsWith('-');
  const unsigned = negative ? value.slice(1) : value;
  const [wholePart, fractionPart = ''] = unsigned.split('.');
  const whole = BigInt(wholePart || '0');
  const fraction = BigInt(fractionPart.padEnd(digits, '0') || '0');
  const amount = whole * (10n ** BigInt(digits)) + fraction;
  if (amount > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return negative ? -Number(amount) : Number(amount);
}

function formatKoboExact(amount: number): string {
  const value = BigInt(amount);
  return `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
}

function safeCallbackPayload(callback: OfferwallCallback): Prisma.InputJsonObject {
  return {
    subId: callback.subId,
    transId: callback.transId,
    offer_name: callback.offerName,
    offer_type: callback.offerType,
    reward: callback.reward,
    reward_name: callback.rewardName,
    ...(callback.rewardValue ? { reward_value: callback.rewardValue } : {}),
    ...(callback.payout ? { payout: callback.payout } : {}),
    ...(callback.country ? { country: callback.country } : {}),
    status: callback.status,
  };
}

export async function recordOfferwallMeRejectedCallback(input: {
  payload: unknown;
  reason: string;
  signatureStatus: 'invalid' | 'missing' | 'unavailable';
  httpResponse?: string;
}): Promise<void> {
  const body = input.payload && typeof input.payload === 'object' && !Array.isArray(input.payload)
    ? input.payload as Record<string, unknown>
    : {};
  const safePayload: Record<string, string> = {};
  for (const key of ['subId', 'transId', 'offer_name', 'offer_type', 'reward', 'reward_name', 'reward_value', 'payout', 'country', 'status']) {
    const value = body[key];
    if (typeof value === 'string' || typeof value === 'number') safePayload[key] = String(value);
  }
  const provider = await prisma.provider.upsert({
    where: { name: 'offerwall-me' },
    create: {
      name: 'offerwall-me',
      providerType: 'offerwall',
      integrationType: 'api',
      status: config.offerwallMe.enabled ? 'active' : 'inactive',
      supportedCountries: [],
    },
    update: {},
  });
  await prisma.providerCallback.create({
    data: {
      providerId: provider.id,
      externalTransactionId: typeof safePayload.transId === 'string' ? safePayload.transId : null,
      trackingReference: typeof safePayload.subId === 'string' ? safePayload.subId : null,
      offerType: typeof safePayload.offer_type === 'string' ? safePayload.offer_type : null,
      callbackPayload: safePayload as Prisma.InputJsonObject,
      signatureStatus: input.signatureStatus,
      processingStatus: 'rejected',
      errorReason: input.reason,
      httpResponse: input.httpResponse ?? '200',
      processedAt: new Date(),
    },
  });
}

export async function ensureOfferwallMeIntegration() {
  const configured = isOfferwallMeConfigured();
  const row = await prisma.offerwallMeIntegration.upsert({
    where: { id: INTEGRATION_ID },
    create: {
      id: INTEGRATION_ID,
      enabled: config.offerwallMe.enabled,
      integrationStatus: configured ? 'configured' : 'unconfigured',
    },
    update: {
      enabled: config.offerwallMe.enabled && configured,
      integrationStatus: configured ? (config.offerwallMe.enabled ? 'configured' : 'disabled') : 'unconfigured',
    },
  });
  return {
    ...row,
    configured,
    available: row.enabled && config.offerwallMe.enabled && configured,
  };
}

export async function setOfferwallMeEnabled(enabled: boolean, actorUserId: string) {
  const configured = isOfferwallMeConfigured();
  const row = await prisma.offerwallMeIntegration.upsert({
    where: { id: INTEGRATION_ID },
    create: {
      id: INTEGRATION_ID,
      enabled: enabled && config.offerwallMe.enabled && configured,
      integrationStatus: configured ? 'configured' : 'unconfigured',
    },
    update: { enabled: enabled && config.offerwallMe.enabled && configured },
  });
  await prisma.auditLog.create({
    data: {
      actorUserId,
      action: 'admin.offerwall_me_enabled_changed',
      affectedRecord: row.id,
      metadata: { enabled: row.enabled },
    },
  });
  return row;
}

export async function getOfferwallMeAvailability() {
  const integration = await ensureOfferwallMeIntegration();
  const diagnostics = getOfferwallMeConfigurationDiagnostics();
  return {
    provider: 'Offerwall.me',
    enabled: integration.available,
    configured: integration.configured,
    status: integration.available ? integration.integrationStatus : 'unavailable',
    lastSuccessfulRequest: integration.lastSuccessfulRequest?.toISOString() ?? null,
    lastErrorAt: integration.lastErrorAt?.toISOString() ?? null,
    lastErrorCode: integration.lastErrorCode,
    postbackUrl: config.offerwallMe.postbackUrl,
    currency: config.offerwallMe.defaultCurrency,
    configuredExchangeRate: config.offerwallMe.exchangeRate,
    environmentEnabled: diagnostics.enabled,
    missingConfiguration: diagnostics.missing,
  };
}

export async function getOfferwallMeEarnings(userId: string, from?: Date) {
  const [rewards, submissions] = await Promise.all([
    prisma.rewardRecord.findMany({
      where: {
        userId,
        ...(from ? { createdAt: { gte: from } } : {}),
        conversion: { provider: { name: 'offerwall-me' } },
      },
      include: {
        conversion: {
          include: {
            provider: true,
            taskAttempt: { include: { task: true } },
            offerwallMeTransaction: true,
          },
        },
      },
    }),
    prisma.offerwallMeSubmission.findMany({
      where: { userId, approvalStatus: 'pending', ...(from ? { submittedAt: { gte: from } } : {}) },
      select: { rewardAmountKobo: true, approvalStatus: true },
    }),
  ]);

  const byType = new Map<string, { approvedKobo: number; reversedKobo: number; pendingKobo: number }>();
  let approvedRewardKobo = 0;
  let reversedRewardKobo = 0;
  let providerPayoutUsd = new Prisma.Decimal(0);
  for (const reward of rewards) {
    const type = reward.conversion.offerwallMeTransaction?.offerType ?? 'offer';
    const values = byType.get(type) ?? { approvedKobo: 0, reversedKobo: 0, pendingKobo: 0 };
    if (reward.rewardStatus === 'reversed') {
      values.reversedKobo += reward.amount;
      reversedRewardKobo += reward.amount;
    } else if (reward.rewardStatus === 'pending') {
      values.pendingKobo += reward.amount;
    } else {
      values.approvedKobo += reward.amount;
      approvedRewardKobo += reward.amount;
      const payout = reward.conversion.offerwallMeTransaction?.payoutUsd;
      if (payout) providerPayoutUsd = providerPayoutUsd.plus(payout);
    }
    byType.set(type, values);
  }
  const pendingReviewRewardKobo = submissions
    .filter((item) => item.approvalStatus === 'pending')
    .reduce((total, item) => total + (item.rewardAmountKobo ?? 0), 0);
  return {
    currency: config.offerwallMe.defaultCurrency,
    approvedRewardKobo,
    pendingRewardKobo: 0,
    pendingReviewRewardKobo,
    reversedRewardKobo,
    providerPayoutUsd: providerPayoutUsd.toString(),
    providerBreakdown: [{ provider: 'Offerwall.me', approvedRewardKobo, reversedRewardKobo }],
    categoryBreakdown: Array.from(byType.entries()).map(([type, amounts]) => ({ type, ...amounts })),
  };
}

async function setIntegrationHealth(success: boolean, errorCode?: string): Promise<void> {
  await prisma.offerwallMeIntegration.upsert({
    where: { id: INTEGRATION_ID },
    create: {
      id: INTEGRATION_ID,
      enabled: config.offerwallMe.enabled && isOfferwallMeConfigured(),
      integrationStatus: success ? 'available' : 'error',
      ...(success ? { lastSuccessfulRequest: new Date() } : { lastErrorAt: new Date(), lastErrorCode: errorCode ?? 'provider_error' }),
    },
    update: success
      ? { integrationStatus: 'available', lastSuccessfulRequest: new Date(), lastErrorCode: null }
      : { integrationStatus: 'error', lastErrorAt: new Date(), lastErrorCode: errorCode ?? 'provider_error' },
  });
}

function campaignId(type: OfferwallInventoryType, item: OfferwallInventoryItem): string | null {
  if (typeof item.id === 'string' && item.id.trim()) return item.id;
  if (typeof item.id === 'number' && Number.isFinite(item.id)) return String(item.id);
  if (typeof item.provider_campaign_id === 'string' && item.provider_campaign_id.trim()) {
    return item.provider_campaign_id;
  }
  if (type === 'ptc' && typeof item.url === 'string') {
    try {
      return new URL(item.url).searchParams.get('1');
    } catch {
      return null;
    }
  }
  return null;
}

function campaignCountries(item: OfferwallInventoryItem): string[] {
  for (const key of ['countries', 'countryEligibility', 'country_eligibility', 'country']) {
    const value = item[key];
    if (Array.isArray(value)) {
      const countries = value.filter((country): country is string => typeof country === 'string')
        .map((country) => country.trim().toUpperCase())
        .filter(Boolean);
      if (countries.length > 0) return countries;
    } else if (typeof value === 'string' && value.trim()) {
      return value.split(',').map((country) => country.trim().toUpperCase()).filter(Boolean);
    }
  }
  return [];
}

function matchesCountry(item: OfferwallInventoryItem, country: string): boolean {
  void country;
  const eligible = campaignCountries(item).map((value) => value.toUpperCase());
  return eligible.includes('ALL') || eligible.includes('NG');
}

function matchesDevice(item: OfferwallInventoryItem, userAgent?: string): boolean {
  const rawDevices = item.devices;
  if (!Array.isArray(rawDevices) || rawDevices.length === 0 || rawDevices.some((d) => String(d).toLowerCase() === 'all')) {
    return true;
  }
  const mobile = /android|iphone|ipad|ipod|mobile/i.test(userAgent ?? '');
  const normalized = rawDevices.map((device) => String(device).toLowerCase());
  return mobile
    ? normalized.some((device) => /mobile|android|ios|iphone|ipad/.test(device))
    : normalized.some((device) => /desktop|web|windows|mac|linux/.test(device));
}

function sanitizeProviderData(value: unknown): Prisma.InputJsonValue | undefined {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeProviderData(item)).filter((item): item is Prisma.InputJsonValue => item !== undefined);
  }
  if (!value || typeof value !== 'object') return undefined;
  const blockedKeys = new Set(['url', 'shortlink', 'token', 'bearer_token', 'secret', 'secret_key', 'signature', 'identitysignature', 'api_key']);
  const output: Record<string, Prisma.InputJsonValue> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (blockedKeys.has(key.toLowerCase())) continue;
    const safeValue = sanitizeProviderData(nested);
    if (safeValue !== undefined) output[key] = safeValue;
  }
  return output;
}

function safeMetadata(item: OfferwallInventoryItem): Prisma.InputJsonObject {
  return (sanitizeProviderData(item) ?? {}) as Prisma.InputJsonObject;
}

function normalizeInventory(type: OfferwallInventoryType, item: OfferwallInventoryItem) {
  const title = typeof item.title === 'string' ? item.title : typeof item.name === 'string' ? item.name : '';
  const reward = item.reward === undefined ? undefined : String(item.reward);
  const rewardMinor = reward ? decimalToMinorUnits(reward) : null;
  const payout = item.payout === undefined ? undefined : String(item.payout);
  const estimatedMinutes = typeof item.loi === 'number'
    ? item.loi
    : type === 'ptc' && typeof item.duration === 'number'
      ? item.duration / 60
      : undefined;
  const devices = Array.isArray(item.devices) ? item.devices.filter((x): x is string => typeof x === 'string') : undefined;
  return {
    provider: 'Offerwall.me',
    providerCampaignId: campaignId(type, item),
    campaignType: type,
    title,
    ...(typeof item.description === 'string' ? { description: item.description } : {}),
    ...(typeof item.instructions === 'string' ? { instructions: item.instructions } : {}),
    ...(typeof item.image === 'string' && item.image ? { image: item.image } : {}),
    ...(type === 'surveys' ? { category: 'survey' } : type === 'ptc' ? { category: 'ptc' } : type === 'shortlinks' ? { category: 'shortlink' } : type === 'tasks' ? { category: 'microtask' } : { category: 'offerwall' }),
    ...(rewardMinor !== null && rewardMinor >= 0 ? { rewardKobo: rewardMinor } : {}),
    currency: config.offerwallMe.defaultCurrency,
    ...(payout ? { providerPayoutUsd: payout } : {}),
    ...(estimatedMinutes !== undefined ? { estimatedMinutes } : {}),
    ...(typeof item.approval_time === 'number' ? { approvalTime: item.approval_time } : {}),
    ...(typeof item.proof_type === 'string' ? { proofType: item.proof_type } : {}),
    ...(typeof item.proof_text === 'string' ? { proofText: item.proof_text } : {}),
    ...(devices ? { deviceRequirements: devices } : {}),
    countryEligibility: campaignCountries(item),
    ...(type === 'ptc' && typeof item.duration === 'number' ? { durationSeconds: item.duration } : {}),
    ...(typeof item.interval === 'number' ? { campaignInterval: item.interval } : {}),
    ...(typeof item.remaining_views === 'number' ? { remainingViews: item.remaining_views } : {}),
    ...(typeof item.daily_limit === 'number' ? { dailyLimit: item.daily_limit } : {}),
    ...(typeof item.shortlink === 'string' && item.shortlink ? { shortlink: item.shortlink } : {}),
    ...(typeof item.has_url === 'boolean' ? { hasUrl: item.has_url } : {}),
  };
}

export async function getOfferwallMeInventory(
  type: OfferwallInventoryType,
  context: OfferwallRequestContext
) {
  const integration = await ensureOfferwallMeIntegration();
  if (!integration.available) throw new OfferwallProviderError('Offerwall.me is unavailable', false, 503);

  const startedAt = Date.now();
  const keyedCache = `${context.userId}:${type}:${context.country}:${context.userAgent ?? ''}`;
  try {
    const cached = inventoryCache.get(keyedCache);
    if (cached && cached.expiresAt > Date.now()) return cached.items;

    const membership = await getCurrentMembership(context.userId);
    const rewardLimit = taskRewardLimitKobo(membership.tier);
    const rawItems = await fetchOfferwallInventory(type, context);
    const fetchedAt = Date.now();
    await synchronizeOfferwallCampaigns(type, rawItems);
    const synchronizedIds = rawItems.map((item) => offerCampaignId(item));
    const approvedCampaigns = await prisma.offerwallMeCampaign.findMany({
      where: {
        campaignType: type,
        providerCampaignId: { in: synchronizedIds },
        active: true,
        eligibilityStatus: 'APPROVED',
        suspendedAt: null,
      },
    });
    const approvedById = new Map(approvedCampaigns.map((campaign) => [campaign.providerCampaignId, campaign]));
    const filtered = rawItems.filter((item) => {
      const campaign = approvedById.get(offerCampaignId(item));
      if (!campaign) return false;
      const rewardMinor = campaign.rewardAmountKobo;
      const eligibleCountries = campaignCountries(item).map((country) => country.toUpperCase());
      return rewardMinor !== null
        && rewardMinor >= 5000
        && (rewardLimit === null || rewardMinor <= rewardLimit)
        && (eligibleCountries.includes('ALL') || eligibleCountries.includes('NG'))
        && matchesDevice(item, context.userAgent);
    });
    const normalized = await Promise.all(filtered.map(async (item) => {
      const base = normalizeInventory(type, item);
      if (typeof item.url !== 'string' || !item.url) return base;
      const destination = new URL(item.url);
      if (!['https:', 'http:'].includes(destination.protocol)) return base;
      const launch = await createOfferwallMeLaunch(context.userId, type, offerCampaignId(item), item.url);
      return { ...base, launchPath: `/api/providers/offerwall-me/open/${launch.id}` };
    }));
    await setIntegrationHealth(true);
    inventoryCache.set(keyedCache, { expiresAt: Date.now() + INVENTORY_CACHE_TTL_MS, items: normalized });
    logger.info({
      provider: 'offerwall-me',
      type,
      receivedCount: rawItems.length,
      eligibleCount: filtered.length,
      providerFetchMs: fetchedAt - startedAt,
      databaseSyncMs: Date.now() - fetchedAt,
    }, 'Offerwall.me inventory synchronized');
    return normalized;
  } catch (error) {
    const membership = await getCurrentMembership(context.userId).catch(() => null);
    const rewardLimit = membership ? taskRewardLimitKobo(membership.tier) : 30_000;
    const fallbackCampaigns = await prisma.offerwallMeCampaign.findMany({
      where: {
        campaignType: type,
        active: true,
        eligibilityStatus: 'APPROVED',
        suspendedAt: null,
      },
      take: 100,
      orderBy: { lastSynchronizedAt: 'desc' },
    });
    const fallback = fallbackCampaigns
      .filter((campaign) => campaign.rewardAmountKobo !== null
        && campaign.rewardAmountKobo >= 5000
        && (rewardLimit === null || campaign.rewardAmountKobo <= rewardLimit)
        && (campaign.countryEligibility.map((country) => country.toUpperCase()).includes('ALL')
          || campaign.countryEligibility.map((country) => country.toUpperCase()).includes('NG')))
      .map((campaign) => {
        const metadata = campaign.metadata && typeof campaign.metadata === 'object'
          ? campaign.metadata as Record<string, unknown>
          : {};
        return {
          provider: 'Offerwall.me',
          providerCampaignId: campaign.providerCampaignId,
          campaignType: type,
          title: typeof metadata.title === 'string' ? metadata.title : typeof metadata.name === 'string' ? metadata.name : campaign.providerCampaignId,
          description: typeof metadata.description === 'string' ? metadata.description : undefined,
          instructions: typeof metadata.instructions === 'string' ? metadata.instructions : undefined,
          rewardKobo: campaign.rewardAmountKobo,
          currency: campaign.currency,
          countryEligibility: campaign.countryEligibility,
        };
      });
    if (fallback.length > 0) {
      inventoryCache.set(keyedCache, { expiresAt: Date.now() + INVENTORY_CACHE_TTL_MS, items: fallback });
      return fallback;
    }
    const code = error instanceof OfferwallProviderError ? String(error.statusCode ?? 'provider_error') : 'provider_error';
    await setIntegrationHealth(false, code);
    logger.warn({ provider: 'offerwall-me', type, code, durationMs: Date.now() - startedAt }, 'Offerwall.me inventory request failed');
    throw error;
  }
}

let cachedTrackingKey: Buffer | null = null;

function trackingEncryptionKey(): Buffer {
  if (cachedTrackingKey) return cachedTrackingKey;
  const secret = config.offerwallMe.secretKey;
  if (!secret) throw new Error('Offerwall.me encryption key unavailable');
  cachedTrackingKey = crypto.scryptSync(secret, 'syncexc-offerwall-me-launch-v1', 32);
  return cachedTrackingKey;
}

function encryptTrackingUrl(value: string): string {
  const key = trackingEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

function decryptTrackingUrl(value: string): string {
  const packed = Buffer.from(value, 'base64');
  const key = trackingEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, packed.subarray(0, 12));
  decipher.setAuthTag(packed.subarray(12, 28));
  return Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString('utf8');
}

export async function createOfferwallMeLaunch(
  userId: string,
  type: OfferwallInventoryType,
  providerCampaignId: string | null,
  trackingUrl: string
) {
  const launch = await prisma.offerwallMeLaunch.create({
    data: {
      userId,
      campaignType: type,
      providerCampaignId,
      trackingUrlCiphertext: encryptTrackingUrl(trackingUrl),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
    select: { id: true, expiresAt: true },
  });
  return launch;
}

export async function consumeOfferwallMeLaunch(launchId: string): Promise<string | null> {
  const now = new Date();
  const launch = await prisma.offerwallMeLaunch.findFirst({
    where: { id: launchId, openedAt: null, expiresAt: { gt: now } },
  });
  if (!launch) return null;
  const claimed = await prisma.offerwallMeLaunch.updateMany({
    where: { id: launch.id, openedAt: null, expiresAt: { gt: now } },
    data: { openedAt: now },
  });
  if (claimed.count !== 1) return null;
  if (launch.providerCampaignId) {
    const campaign = await prisma.offerwallMeCampaign.findFirst({
      where: {
        campaignType: launch.campaignType,
        providerCampaignId: launch.providerCampaignId,
        active: true,
        eligibilityStatus: 'APPROVED',
        suspendedAt: null,
      },
    });
    if (!campaign) return null;
  }
  const destination = decryptTrackingUrl(launch.trackingUrlCiphertext);
  const url = new URL(destination);
  if (!['https:', 'http:'].includes(url.protocol)) return null;
  return destination;
}

export async function submitOfferwallMeTask(input: {
  context: OfferwallRequestContext;
  taskId: string;
  proof?: string;
  proofImage?: { buffer: Buffer; mimeType: string; filename: string };
}) {
  const task = await prisma.offerwallMeCampaign.findFirst({
    where: { campaignType: 'tasks', providerCampaignId: input.taskId, active: true },
    select: {
      id: true,
      active: true,
      eligibilityStatus: true,
      suspendedAt: true,
      rewardAmountKobo: true,
      metadata: true,
    },
  });
  if (!task) throw new OfferwallProviderError('Offerwall.me task is not in current inventory', false, 404);
  if (task.eligibilityStatus !== 'APPROVED' || !task.active || task.suspendedAt) {
    throw new OfferwallProviderError('This task is not approved for the marketplace', false, 403);
  }
  const membership = await getCurrentMembership(input.context.userId);
  const rewardLimit = taskRewardLimitKobo(membership.tier);
  if (rewardLimit !== null && task.rewardAmountKobo !== null && task.rewardAmountKobo > rewardLimit) {
    throw new OfferwallProviderError('This task exceeds your membership tier reward limit', false, 403);
  }
  const details = task.metadata as Record<string, unknown>;
  const proofType = typeof details.proof_type === 'string' ? details.proof_type.toLowerCase() : '';
  if (proofType !== 'image' && proofType !== 'text') {
    throw new OfferwallProviderError('This Offerwall.me task does not declare a supported proof type', false, 400);
  }
  if (proofType === 'image' && !input.proofImage) {
    throw new OfferwallProviderError('This Offerwall.me task requires image proof', false, 400);
  }
  if (proofType === 'image' && input.proof !== undefined) {
    throw new OfferwallProviderError('This Offerwall.me task accepts image proof only', false, 400);
  }
  if (proofType === 'text' && !input.proof?.trim()) {
    throw new OfferwallProviderError('This Offerwall.me task requires text proof', false, 400);
  }
  if (proofType === 'text' && input.proofImage) {
    throw new OfferwallProviderError('This Offerwall.me task accepts text proof only', false, 400);
  }
  const pendingSubmission = await prisma.offerwallMeSubmission.findFirst({
    where: { userId: input.context.userId, providerTaskId: input.taskId, approvalStatus: 'pending' },
    select: { id: true },
  });
  if (pendingSubmission) {
    throw new OfferwallProviderError('You already have a pending submission for this task', false, 409);
  }
  if (input.proofImage) {
    if (input.proofImage.buffer.length > 5 * 1024 * 1024 || !isValidProofImage(input.proofImage.buffer, input.proofImage.mimeType)) {
      throw new OfferwallProviderError('Proof image must be a valid JPG, PNG, or WEBP file up to 5 MB', false, 400);
    }
  }

  const response = await submitOfferwallTask({ ...input, taskId: input.taskId });
  const responseData = response.data && typeof response.data === 'object'
    ? response.data as Record<string, unknown>
    : undefined;
  const statusValue = [response.status, responseData?.status]
    .find((value) => typeof value === 'string' && ['approved', 'pending'].includes(value.toLowerCase()));
  const rawStatus = typeof statusValue === 'string' ? statusValue.toLowerCase() : '';
  if (rawStatus !== 'approved' && rawStatus !== 'pending') {
    throw new OfferwallProviderError('Offerwall.me returned an unsupported task status', true, 502);
  }
  const submissionReference = typeof response.id === 'string' || typeof response.id === 'number'
    ? String(response.id)
    : null;
  const submission = await prisma.offerwallMeSubmission.create({
    data: {
      userId: input.context.userId,
      campaignId: task.id,
      providerTaskId: input.taskId,
      rewardAmountKobo: task.rewardAmountKobo,
      proofType: input.proofImage ? 'image' : 'text',
      submissionReference,
      providerResponse: safeMetadata(response),
      approvalStatus: rawStatus,
    },
  });
  return { status: rawStatus, submissionId: submission.id };
}

export function isValidProofImage(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'image/webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

export async function recordOfferwallMeCallback(callback: OfferwallCallback) {
  const provider = await prisma.provider.upsert({
    where: { name: 'offerwall-me' },
    create: {
      name: 'offerwall-me',
      providerType: 'offerwall',
      integrationType: 'api',
      status: config.offerwallMe.enabled ? 'active' : 'inactive',
      supportedCountries: [],
    },
    update: {},
  });
  const audit = await prisma.providerCallback.create({
    data: {
      providerId: provider.id,
      externalTransactionId: callback.transId,
      trackingReference: callback.subId,
      offerType: callback.offerType,
      callbackPayload: safeCallbackPayload(callback),
      signatureStatus: 'valid',
      processingStatus: 'received',
    },
  });

  if (!SUPPORTED_OFFER_TYPES.has(callback.offerType)) {
    await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'rejected', errorReason: 'unsupported_offer_type', httpResponse: '200', processedAt: new Date() } });
    return { processed: false, reason: 'unsupported_offer_type' };
  }

  const user = await prisma.user.findUnique({ where: { id: callback.subId }, select: { id: true } });
  if (!user) {
    await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'failed', errorReason: 'unknown_user', httpResponse: '200', processedAt: new Date() } });
    return { processed: false, reason: 'unknown_user' };
  }

  let approvedCampaignId: string | null = null;
  if (callback.status === '1') {
    const existingTransaction = await prisma.offerwallMeTransaction.findUnique({
      where: { providerTransactionId: callback.transId },
    });
    if (!existingTransaction) {
      const campaignType = callback.offerType === 'offer'
        ? 'offers'
        : callback.offerType === 'task'
          ? 'tasks'
          : callback.offerType === 'shortlink'
            ? 'shortlinks'
            : callback.offerType === 'ptc'
              ? 'ptc'
              : 'offers';
      const campaigns = await prisma.offerwallMeCampaign.findMany({
        where: { campaignType, active: true, eligibilityStatus: 'APPROVED', suspendedAt: null },
        select: { id: true, metadata: true },
      });
      const matchedCampaign = campaigns.find((campaign) => {
        const metadata = campaign.metadata && typeof campaign.metadata === 'object'
          ? campaign.metadata as Record<string, unknown>
          : {};
        const title = typeof metadata.title === 'string'
          ? metadata.title
          : typeof metadata.name === 'string'
            ? metadata.name
            : '';
        return title === callback.offerName;
      });
      if (!matchedCampaign) {
        await prisma.providerCallback.update({
          where: { id: audit.id },
          data: { processingStatus: 'rejected', errorReason: 'campaign_not_approved', httpResponse: '200', processedAt: new Date() },
        });
        return { processed: false, reason: 'campaign_not_approved' };
      }
      approvedCampaignId = matchedCampaign.id;
    }
  }

  const amountKobo = decimalToMinorUnits(callback.reward);
  if (amountKobo === null || amountKobo <= 0 || callback.rewardName !== config.offerwallMe.defaultCurrency) {
    await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'rejected', errorReason: 'invalid_reward_or_currency', httpResponse: '200', processedAt: new Date() } });
    return { processed: false, reason: 'invalid_reward_or_currency' };
  }

  const payoutUsd = callback.payout === undefined ? null : decimalToMinorUnits(callback.payout, 6);
  const rewardValue = callback.rewardValue === undefined ? null : decimalToMinorUnits(callback.rewardValue, 6);
  if ((callback.payout !== undefined && (payoutUsd === null || payoutUsd < 0)) ||
    (callback.rewardValue !== undefined && (rewardValue === null || rewardValue < 0))) {
    await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'rejected', errorReason: 'invalid_payout_metadata', httpResponse: '200', processedAt: new Date() } });
    return { processed: false, reason: 'invalid_payout_metadata' };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.offerwallMeTransaction.findUnique({
        where: { providerTransactionId: callback.transId },
      });

      if (callback.status === '1') {
        if (existing) {
          if (existing.userId !== user.id || existing.rewardAmountKobo !== amountKobo || existing.rewardName !== callback.rewardName) {
            throw new Error('TRANSACTION_ID_COLLISION');
          }
          return { state: 'duplicate' as const, rewardAmount: existing.rewardAmountKobo };
        }

        const split = calculateRewardSplit({
          originalAmount: amountKobo,
          originalCurrency: callback.rewardName,
          userPercent: DEFAULT_USER_PERCENT,
          platformPercent: DEFAULT_PLATFORM_PERCENT,
          targetCurrency: callback.rewardName,
        });
        const now = new Date();
        const conversion = await tx.conversion.create({
          data: {
            providerId: provider.id,
            userId: user.id,
            taskAttemptId: null,
            externalTransactionId: callback.transId,
            originalAmount: amountKobo,
            originalCurrency: callback.rewardName,
            convertedAmount: split.convertedAmount,
            userReward: split.userReward,
            platformMargin: split.platformMargin,
            status: 'approved',
            conversionTimestamp: now,
            approvedAt: now,
          },
        });
        const reward = await tx.rewardRecord.create({
          data: {
            userId: user.id,
            conversionId: conversion.id,
            amount: split.userReward,
            currency: callback.rewardName,
            rewardStatus: 'available',
          },
        });
        await postTransactionWithClient(tx, {
          transactionType: 'offerwall_me.reward.approved',
          description: `Offerwall.me ${callback.offerType} reward approved`,
          sourceReference: callback.transId,
          lines:
            [
              { accountCode: LEDGER_ACCOUNT_CODES.PROVIDER_RECEIVABLES, debitKobo: amountKobo },
              { accountCode: LEDGER_ACCOUNT_CODES.AVAILABLE_USER_REWARDS, creditKobo: split.userReward },
              { accountCode: LEDGER_ACCOUNT_CODES.PLATFORM_OPERATING_REVENUE, creditKobo: split.platformMargin },
            ],
        });
        await tx.offerwallMeTransaction.create({
          data: {
            providerTransactionId: callback.transId,
            userId: user.id,
            conversionId: conversion.id,
            offerName: callback.offerName,
            offerType: callback.offerType,
            rewardAmountKobo: amountKobo,
            rewardName: callback.rewardName,
            rewardValue: callback.rewardValue === undefined ? undefined : new Prisma.Decimal(callback.rewardValue),
            payoutUsd: callback.payout === undefined ? undefined : new Prisma.Decimal(callback.payout),
            status: 'approved',
            campaignId: approvedCampaignId,
            rawCallback: safeCallbackPayload(callback),
            signatureVerified: true,
            processedAt: now,
          },
        });
        await tx.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'processed', httpResponse: '200', processedAt: now } });
        return { state: 'approved' as const, rewardAmount: reward.amount };
      }

      if (!existing) throw new Error('REVERSAL_ORIGINAL_NOT_FOUND');
      await tx.$queryRaw`SELECT "id" FROM "OfferwallMeTransaction" WHERE "id" = ${existing.id} FOR UPDATE`;
      const locked = await tx.offerwallMeTransaction.findUnique({ where: { id: existing.id } });
      if (!locked) throw new Error('REVERSAL_ORIGINAL_NOT_FOUND');
      if (locked.userId !== user.id || locked.rewardAmountKobo !== amountKobo || locked.rewardName !== callback.rewardName) {
        throw new Error('REVERSAL_MISMATCH');
      }
      if (locked.status === 'reversed') return { state: 'duplicate' as const, rewardAmount: locked.rewardAmountKobo };
      if (!locked.conversionId) throw new Error('REVERSAL_ORIGINAL_NOT_FOUND');

      await tx.$queryRaw`SELECT "id" FROM "RewardRecord" WHERE "conversionId" = ${locked.conversionId} FOR UPDATE`;
      const reward = await tx.rewardRecord.findUnique({ where: { conversionId: locked.conversionId } });
      if (!reward) throw new Error('REVERSAL_REWARD_NOT_FOUND');
      const now = new Date();
      if (reward.rewardStatus === 'reserved') throw new Error('REVERSAL_WITHDRAWAL_IN_PROGRESS');
      if (reward.rewardStatus === 'withdrawn') {
        await postTransactionWithClient(tx, {
          transactionType: 'offerwall_me.reward.recovery_receivable',
          description: 'Offerwall.me reversal after reward withdrawal',
          sourceReference: callback.transId,
          lines:
            [
              { accountCode: LEDGER_ACCOUNT_CODES.OFFERWALL_RECOVERY_RECEIVABLES, debitKobo: amountKobo },
              { accountCode: LEDGER_ACCOUNT_CODES.PROVIDER_RECEIVABLES, creditKobo: amountKobo },
            ],
        });
      } else {
        const liabilityCode = reward.rewardStatus === 'pending'
          ? LEDGER_ACCOUNT_CODES.PENDING_USER_REWARDS
          : LEDGER_ACCOUNT_CODES.AVAILABLE_USER_REWARDS;
        if (!['pending', 'available'].includes(reward.rewardStatus)) {
          throw new Error('REVERSAL_INVALID_REWARD_STATE');
        }
        const platformMargin = Math.max(0, locked.rewardAmountKobo - reward.amount);
        await postTransactionWithClient(tx, {
          transactionType: 'offerwall_me.reward.reversed',
          description: 'Offerwall.me reward reversed',
          sourceReference: callback.transId,
          lines:
            [
              { accountCode: liabilityCode, debitKobo: reward.amount },
              ...(platformMargin > 0
                ? [{ accountCode: LEDGER_ACCOUNT_CODES.PLATFORM_OPERATING_REVENUE, debitKobo: platformMargin }]
                : []),
              { accountCode: LEDGER_ACCOUNT_CODES.PROVIDER_RECEIVABLES, creditKobo: locked.rewardAmountKobo },
            ],
        });
      }
      await tx.rewardRecord.update({ where: { id: reward.id }, data: { rewardStatus: 'reversed' } });
      await tx.conversion.update({ where: { id: locked.conversionId }, data: { status: 'reversed', reversedAt: now } });
      await tx.offerwallMeTransaction.update({ where: { id: locked.id }, data: { status: 'reversed', reversedAt: now } });
      await tx.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'processed', httpResponse: '200', processedAt: now } });
      return { state: 'reversed' as const, rewardAmount: reward.amount };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (result.state === 'duplicate') {
      await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'duplicate', httpResponse: '200', processedAt: new Date() } });
      return { processed: true, reason: 'duplicate' };
    }
    try {
      await notifyUser({
        userId: user.id,
        type: 'reward',
        title: result.state === 'approved' ? 'Offerwall reward approved' : 'Offerwall reward reversed',
        body: result.state === 'approved'
          ? `A reward of ${formatKoboExact(result.rewardAmount)} NGN was added to your available balance.`
          : 'An Offerwall.me reward was reversed.',
      });
    } catch (notificationError) {
      logger.warn({ err: notificationError, transactionId: callback.transId }, 'Offerwall.me notification failed after transaction commit');
    }
    return { processed: true, reason: result.state };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'processing_error';
    if (message === 'REVERSAL_ORIGINAL_NOT_FOUND' || message === 'REVERSAL_WITHDRAWAL_IN_PROGRESS') {
      await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'failed', errorReason: 'original_transaction_not_found', httpResponse: '503', processedAt: new Date() } });
      return {
        processed: false,
        reason: message === 'REVERSAL_WITHDRAWAL_IN_PROGRESS'
          ? 'retryable_reversal_withdrawal_in_progress'
          : 'retryable_reversal_without_original',
      };
    }
    if (message === 'REVERSAL_MISMATCH' || message === 'REVERSAL_INVALID_REWARD_STATE') {
      await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'rejected', errorReason: message.toLowerCase(), httpResponse: '200', processedAt: new Date() } });
      return { processed: false, reason: message.toLowerCase() };
    }
    if (message === 'TRANSACTION_ID_COLLISION') {
      await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'rejected', errorReason: 'transaction_id_collision', httpResponse: '200', processedAt: new Date() } });
      return { processed: false, reason: 'transaction_id_collision' };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'duplicate', httpResponse: '200', processedAt: new Date() } });
      return { processed: true, reason: 'duplicate' };
    }
    await prisma.providerCallback.update({ where: { id: audit.id }, data: { processingStatus: 'failed', errorReason: 'internal_processing_error', httpResponse: '503', processedAt: new Date() } });
    logger.error({ err: error, transactionId: callback.transId }, 'Offerwall.me transaction processing failed');
    throw error;
  }
}
