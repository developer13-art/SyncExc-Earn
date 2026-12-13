import crypto from 'crypto';
import { config } from '../config';

export interface OfferwallIdentity {
  identityExpires: string;
  identitySignature: string;
}

export function isOfferwallMeConfigured(): boolean {
  const provider = config.offerwallMe;
  const rateDigits = provider.exchangeRate.replace('.', '');
  const exchangeRateValid = /^\d+(?:\.\d{1,6})?$/.test(provider.exchangeRate) && BigInt(rateDigits || '0') > 0n;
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
