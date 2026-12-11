import crypto from 'crypto';
import { config } from '../config';
import type {
  ProviderAdapter,
  ProviderVerificationResult,
} from './types';

const OFFERWALL_ENTRY_URL = 'https://offerwall.me/wall';

export const offerwallAdapter: ProviderAdapter = {
  name: 'offerwall',

  verifyCallback(input): ProviderVerificationResult {
    const secret = config.providers.offerwall.secret;
    const appId = config.providers.offerwall.appId;

    if (!secret || !appId) {
      return { valid: false, reason: 'provider_not_configured' };
    }

    const body = input.rawBody as Record<string, unknown> | undefined;
    if (!body) return { valid: false, reason: 'empty_body' };

    const signature = (body.signature as string | undefined) ?? input.signature;
    if (!signature) return { valid: false, reason: 'missing_signature' };

    const txId = body.transaction_id as string | undefined;
    const userId = body.user_id as string | undefined;
    const amount = body.amount as number | string | undefined;
    const status = (body.status as string | undefined) ?? 'complete';

    if (!txId || !userId || amount === undefined) {
      return { valid: false, reason: 'missing_required_fields' };
    }

    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${txId}:${userId}:${amount}`)
      .digest('hex');

    if (expected !== signature) {
      return { valid: false, reason: 'invalid_signature' };
    }

    if (status === 'reversed' || status === 'chargeback') {
      return {
        valid: true,
        payload: {
          externalTransactionId: txId,
          trackingReference: userId,
          amountKobo: 0,
          currency: 'NGN',
          status: 'reversed',
          rawPayload: body,
        },
      };
    }

    if (status !== 'complete') {
      return { valid: false, reason: 'invalid_status' };
    }

    const amountKobo = Math.round(Number(amount) * 100);

    return {
      valid: true,
      payload: {
        externalTransactionId: txId,
        trackingReference: userId,
        amountKobo,
        currency: 'NGN',
        status: 'approved',
        rawPayload: body,
      },
    };
  },

  buildEntryUrl(input): string {
    const params = new URLSearchParams({
      app_id: config.providers.offerwall.appId,
      user_id: input.userId,
      sub1: input.trackingReference,
    });
    return `${OFFERWALL_ENTRY_URL}?${params.toString()}`;
  },
};