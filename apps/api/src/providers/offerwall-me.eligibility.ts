export type OfferEligibilityStatus = 'APPROVED' | 'REVIEW' | 'REJECTED';

export interface OfferEligibilityResult {
  status: OfferEligibilityStatus;
  reasons: string[];
  hardRejected: boolean;
  nigeriaConfirmed: boolean;
  incentivizedConfirmed: boolean;
  currencyConfirmed: boolean;
  rewardKobo: number | null;
  currency: string | null;
}

export interface OfferEligibilityOptions {
  placementCurrency: string;
  currencyConfirmed: boolean;
  incentivizedTrafficConfirmed: boolean;
  highRewardReviewThresholdKobo: number;
}

const GAMBLING = /\b(gambling|betting|sportsbook|casino|wager(?:ing)?|lotter(?:y|ies)|roulette|poker|slots?)\b/i;
const DEPOSIT_REQUIREMENT = /\b(make|place|fund|add|top\s*up|pay)\b.{0,30}\b(deposit|funds?|balance|wallet|account)\b|\b(deposit|fund|top\s*up)\b.{0,30}\b(account|wallet|balance|money|funds?)\b|\b(pay|purchase)\b.{0,30}\b(to\s+unlock|to\s+withdraw)\b/i;
const PURCHASE_REQUIREMENT = /\b(must|need|required|complete|make|buy|purchase|subscribe)\b.{0,35}\b(purchase|buy|product|subscription|subscribe|paid\s+plan|membership)\b|\b(purchase|buy|subscribe|subscription)\b.{0,35}\b(required|before\s+(?:earning|reward|payout)|to\s+(?:earn|receive))\b/i;
const FINANCIAL_COMMITMENT = /\b(loan|lending|credit\s+(?:card|application|check)|investment|investing|trading\s+(?:account|deposit)|funded\s+account)\b/i;
const RISK_MENTION = /\b(deposit|purchase|subscription|wager|payment|financial\s+account|loan|credit|investment|trading)\b/i;
const SENSITIVE_IDENTITY = /\b(passport|national\s+id|government\s+id|social\s+security|ssn|selfie|biometric|identity\s+verification)\b/i;

export function parseProviderRewardKobo(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const raw = String(value).trim();
  if (!/^(?:\d+)(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ''] = raw.split('.');
  const amount = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return amount > 0n && amount <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(amount) : null;
}

function normalizedCountries(item: Record<string, unknown>): string[] | null {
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
  return null;
}

function hasExplicitIncentiveDenial(item: Record<string, unknown>): boolean {
  const keys = ['incentivized_traffic', 'incentivised_traffic', 'incentivized', 'incentivised', 'incentive_allowed', 'allow_incentive', 'traffic_eligibility'];
  return keys.some((key) => {
    const value = item[key];
    if (value === false || value === 0) return true;
    return typeof value === 'string' && /^(no|false|denied|prohibited|organic\s+only)$/i.test(value.trim());
  });
}

function hasExplicitIncentiveApproval(item: Record<string, unknown>): boolean {
  const keys = ['incentivized_traffic', 'incentivised_traffic', 'incentivized', 'incentivised', 'incentive_allowed', 'allow_incentive', 'traffic_eligibility'];
  return keys.some((key) => {
    const value = item[key];
    if (value === true || value === 1) return true;
    return typeof value === 'string' && /^(yes|true|allowed|approved|incentivized|incentivised)$/i.test(value.trim());
  });
}

function isSafeDestination(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === 'https:'
      && !url.username
      && !url.password
      && hostname !== 'localhost'
      && !hostname.endsWith('.localhost')
      && !hostname.endsWith('.local')
      && !hostname.endsWith('.internal')
      && !hostname.endsWith('.test')
      && !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);
  } catch {
    return false;
  }
}

export function classifyOfferwallOffer(
  item: Record<string, unknown>,
  options: OfferEligibilityOptions
): OfferEligibilityResult {
  const reasons = new Set<string>();
  let hardRejected = false;
  const countries = normalizedCountries(item);
  const nigeriaConfirmed = countries?.some((country) => country === 'NG' || country === 'ALL') ?? false;
  const rawCurrency = item.reward_currency ?? item.currency ?? item.reward_name;
  const currency = typeof rawCurrency === 'string' && rawCurrency.trim()
    ? rawCurrency.trim().toUpperCase()
    : options.placementCurrency.trim().toUpperCase() || null;
  const currencyConfirmed = currency !== null
    && currency === options.placementCurrency.toUpperCase()
    && (options.currencyConfirmed || Boolean(rawCurrency));
  const amountSource = item.reward;
  const rewardKobo = parseProviderRewardKobo(amountSource);

  if (!countries || countries.length === 0) {
    reasons.add('country_targeting_missing');
  } else if (!nigeriaConfirmed) {
    reasons.add('not_available_in_nigeria');
    hardRejected = true;
  }

  if (hasExplicitIncentiveDenial(item)) {
    reasons.add('provider_prohibits_incentivized_traffic');
    hardRejected = true;
  }
  const incentivizedConfirmed = hasExplicitIncentiveApproval(item)
    || options.incentivizedTrafficConfirmed;
  if (!incentivizedConfirmed && !hardRejected) reasons.add('incentivized_traffic_permission_unconfirmed');

  const text = flattenProviderText(item).join(' ');
  if (GAMBLING.test(text)) {
    reasons.add('gambling_or_wagering');
    hardRejected = true;
  }
  if (DEPOSIT_REQUIREMENT.test(text)) {
    reasons.add('deposit_or_payment_requirement');
    hardRejected = true;
  }
  if (PURCHASE_REQUIREMENT.test(text)) {
    reasons.add('purchase_or_subscription_requirement');
    hardRejected = true;
  }
  if (FINANCIAL_COMMITMENT.test(text)) {
    reasons.add('financial_commitment');
    hardRejected = true;
  }
  if (RISK_MENTION.test(text) && !hardRejected) reasons.add('financial_requirement_needs_review');
  if (SENSITIVE_IDENTITY.test(text)) reasons.add('sensitive_identity_requirement_needs_review');

  const title = typeof item.title === 'string' ? item.title.trim() : typeof item.name === 'string' ? item.name.trim() : '';
  const description = [item.description, item.instructions, item.requirements]
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .join(' ')
    .trim();
  if (!title) reasons.add('title_missing');
  if (!description || description.length < 20) reasons.add('requirements_unclear');

  if (typeof item.url !== 'string' || !item.url.trim()) {
    reasons.add('destination_missing');
  } else if (!isSafeDestination(item.url)) {
    reasons.add('destination_invalid_or_unsupported');
    hardRejected = true;
  }
  const hasStableId = [item.id, item.provider_campaign_id].some((value) =>
    (typeof value === 'string' && value.trim().length > 0) || (typeof value === 'number' && Number.isFinite(value))
  );
  if (!hasStableId) reasons.add('provider_campaign_id_missing');

  if (rewardKobo === null) {
    reasons.add('reward_missing_or_invalid');
    hardRejected = true;
  }
  if (!currency) {
    reasons.add('currency_missing');
  } else if (currency !== 'NGN') {
    reasons.add('unsupported_reward_currency');
    hardRejected = true;
  } else if (!currencyConfirmed) {
    reasons.add('placement_currency_unconfirmed');
  }
  if (rewardKobo !== null && rewardKobo >= options.highRewardReviewThresholdKobo) {
    reasons.add('high_reward_requires_review');
  }

  const status: OfferEligibilityStatus = hardRejected
    ? 'REJECTED'
    : reasons.size > 0 || !nigeriaConfirmed || !incentivizedConfirmed || !currencyConfirmed
      ? 'REVIEW'
      : 'APPROVED';
  return {
    status,
    reasons: [...reasons],
    hardRejected,
    nigeriaConfirmed,
    incentivizedConfirmed,
    currencyConfirmed,
    rewardKobo,
    currency,
  };
}

export function applyManualOfferDecision(input: {
  classification: OfferEligibilityResult;
  decision: 'APPROVED' | 'REJECTED';
  reason: string;
}): OfferEligibilityResult {
  if (!input.reason.trim()) throw new Error('A manual decision reason is required');
  if (input.decision === 'APPROVED' && (
    input.classification.hardRejected
    || !input.classification.nigeriaConfirmed
    || !input.classification.incentivizedConfirmed
    || !input.classification.currencyConfirmed
  )) {
    throw new Error('This offer cannot be manually approved because a mandatory eligibility condition is not met');
  }
  return {
    ...input.classification,
    status: input.decision,
    reasons: [...input.classification.reasons, `manual_${input.decision.toLowerCase()}: ${input.reason.trim()}`],
  };
}

function flattenProviderText(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(flattenProviderText);
  if (value && typeof value === 'object') return Object.values(value).flatMap(flattenProviderText);
  return [];
}