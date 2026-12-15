import crypto from 'crypto';
import { config } from '../config';

export interface OfferwallIdentity {
  identityExpires: string;
  identitySignature: string;
}

export function getOfferwallMeConfigurationDiagnostics() {
  const provider = config.offerwallMe;
  const normalizedRate = provider.exchangeRate.trim();
  const rateDigits = normalizedRate.replace('.', '');
  let exchangeRateValid = false;
  try {
    exchangeRateValid = /^\d+(?:\.\d{1,6})?$/.test(normalizedRate) && BigInt(rateDigits || '0') > 0n;
  } catch {
    exchangeRateValid = false;
  }
  const missing: string[] = [];
  if (!provider.apiKey) missing.push('OFFERWALL_ME_API_KEY');
  if (!provider.secretKey) missing.push('OFFERWALL_ME_SECRET_KEY');
  if (!provider.bearerToken) missing.push('OFFERWALL_ME_BEARER_TOKEN');
  if (!Number.isInteger(provider.identityTtlSeconds) || provider.identityTtlSeconds < 1 || provider.identityTtlSeconds > 86400) {
    missing.push('OFFERWALL_ME_IDENTITY_TTL_SECONDS');
  }
  if (!/^[A-Z]{3}$/.test(provider.defaultCurrency)) missing.push('OFFERWALL_ME_DEFAULT_CURRENCY');
  if (!exchangeRateValid) missing.push('OFFERWALL_ME_EXCHANGE_RATE');
  if (!provider.enabled) missing.push('OFFERWALL_ME_ENABLED');

  return { configured: missing.length === 0, enabled: provider.enabled, missing };
}

export function isOfferwallMeConfigured(): boolean {
  const provider = config.offerwallMe;
  const normalizedRate = provider.exchangeRate.trim();
  const rateDigits = normalizedRate.replace('.', '');
  let exchangeRateValid = false;
  try {
    exchangeRateValid = /^\d+(?:\.\d{1,6})?$/.test(normalizedRate) && BigInt(rateDigits || '0') > 0n;
  } catch {
    exchangeRateValid = false;
  }
  return Boolean(
    provider.apiKey &&
    provider.secretKey &&
    provider.bearerToken &&
    Number.isInteger(provider.identityTtlSeconds) &&
    provider.identityTtlSeconds >= 1 &&
    provider.identityTtlSeconds <= 86400 &&
    /^[A-Z]{3}$/.test(provider.defaultCurrency) &&
    exchangeRateValid
  );
}

export function createOfferwallIdentity(userId: string, nowSeconds = Math.floor(Date.now() / 1000)):
OfferwallIdentity {
  const { apiKey, secretKey, identityTtlSeconds } = config.offerwallMe;
  if (!apiKey || !secretKey) throw new Error('Offerwall.me identity credentials are unavailable');
  if (!userId || userId.includes('\n')) throw new Error('Invalid Offerwall.me user identity');
  if (!Number.isInteger(identityTtlSeconds) || identityTtlSeconds < 1 || identityTtlSeconds > 86400) {
    throw new Error('Offerwall.me identity TTL must be between 1 and 86400 seconds');
  }

  const identityExpires = String(nowSeconds + identityTtlSeconds);
  const message = `offerwall-user-v1\n${apiKey}\n${userId}\n${identityExpires}`;
  const identitySignature = crypto
    .createHmac('sha256', secretKey)
    .update(message, 'utf8')
    .digest('hex');

  return { identityExpires, identitySignature };
}

export function verifyOfferwallIdentity(input: {
  userId: string;
  identityExpires: string;
  identitySignature: string;
  nowSeconds?: number;
}): boolean {
  const { apiKey, secretKey } = config.offerwallMe;
  if (!apiKey || !secretKey || !/^\d+$/.test(input.identityExpires)) return false;
  if (!/^[a-f0-9]{64}$/i.test(input.identitySignature) || !input.userId || input.userId.includes('\n')) {
    return false;
  }

  const nowSeconds = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const expiry = Number(input.identityExpires);
  if (!Number.isSafeInteger(expiry) || expiry <= nowSeconds || expiry > nowSeconds + 86400) return false;

  const message = `offerwall-user-v1\n${apiKey}\n${input.userId}\n${input.identityExpires}`;
  const expected = crypto.createHmac('sha256', secretKey).update(message, 'utf8').digest();
  const provided = Buffer.from(input.identitySignature, 'hex');
  return provided.length === expected.length && crypto.timingSafeEqual(expected, provided);
}
