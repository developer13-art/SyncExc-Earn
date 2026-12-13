import crypto from 'crypto';
import { config } from '../config';
import type {
  ProviderAdapter,
  ProviderVerificationResult,
} from './types';

function decimalToKobo(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(trimmed)) return null;

  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [wholePart, fractionPart = ''] = unsigned.split('.');
  const whole = BigInt(wholePart || '0');
  const fraction = fractionPart.padEnd(2, '0').slice(0, 2);
  const kobo = whole * 100n + BigInt(fraction || '0');
  if (kobo > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return negative ? -Number(kobo) : Number(kobo);
}

export const offerwallAdapter: ProviderAdapter = {
  name: 'offerwall',

  verifyCallback(input): ProviderVerificationResult {
    const secret = config.providers.offerwall.secret;
    const publicKey = config.providers.offerwall.appId;

    if (!secret || !publicKey) {
      return { valid: false, reason: 'provider_not_configured' };
    }

    const body = input.rawBody as Record<string, unknown> | undefined;
    if (!body) return { valid: false, reason: 'empty_body' };

    const subId = typeof body.subId === 'string' ? body.subId : undefined;
    const transId = typeof body.transId === 'string' ? body.transId : undefined;
    const reward = typeof body.reward === 'string' || typeof body.reward === 'number'
      ? String(body.reward)
      : undefined;
    const status = typeof body.status === 'string' || typeof body.status === 'number'
      ? String(body.status)
      : undefined;
    const signature = typeof body.signature === 'string' ? body.signature : undefined;

    if (!subId || !transId || !reward) {
      return { valid: false, reason: 'missing_required_fields' };
    }
    if (!signature) return { valid: false, reason: 'missing_signature' };
    if (status !== '1' && status !== '2') {
      return { valid: false, reason: 'invalid_status' };
    }

    const expected = crypto
      .createHash('md5')
      .update(`${subId}${transId}${reward}${secret}`)
      .digest('hex');

    if (signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
      return { valid: false, reason: 'invalid_signature' };
    }

    const amountKobo = decimalToKobo(reward);
    if (amountKobo === null || amountKobo <= 0) {
      return { valid: false, reason: 'invalid_reward' };
    }

    const rewardName = typeof body.reward_name === 'string' ? body.reward_name : 'NGN';

    return {
      valid: true,
      payload: {
        externalTransactionId: transId,
        trackingReference: subId,
        amountKobo,
        currency: rewardName,
        status: status === '1' ? 'approved' : 'reversed',
        rawPayload: body,
      },
    };
  },

  buildEntryUrl(input): string {
    const publicKey = config.providers.offerwall.appId;
    const secret = config.providers.offerwall.secret;
    if (!publicKey || !secret) {
      throw new Error('Offerwall.me public key and secret are required');
    }

    const expires = String(Math.floor(Date.now() / 1000) + 3600);
    const message = `offerwall-user-v1\n${publicKey}\n${input.trackingReference}\n${expires}`;
    const identitySignature = crypto
      .createHmac('sha256', secret)
      .update(message)
      .digest('hex');
    const params = new URLSearchParams({
      identityExpires: expires,
      identitySignature,
    });

    return `https://offerwall.me/offerwall/${encodeURIComponent(publicKey)}/${encodeURIComponent(input.trackingReference)}?${params.toString()}`;
  },
};