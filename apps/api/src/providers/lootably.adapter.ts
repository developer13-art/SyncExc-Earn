import crypto from 'crypto';
import { config } from '../config';
import type {
  ProviderAdapter,
  ProviderVerificationResult,
} from './types';

const LOOTABLY_ENTRY_URL = 'https://wall.lootably.com/';

export const lootablyAdapter: ProviderAdapter = {
  name: 'lootably',

  verifyCallback(input): ProviderVerificationResult {
    const secret = config.providers.lootably.secret;
    const appId = config.providers.lootably.appId;

    if (!secret || !appId) {
      return { valid: false, reason: 'provider_not_configured' };
    }

    const query = input.query;
    const user_id = query.user_id;
    const transaction_id = query.transaction_id;
    const revenue = query.revenue;
    const currency = query.currency ?? 'USD';
    const signature = query.signature;
    const status = query.status;

    if (!user_id || !transaction_id || !signature) {
      return { valid: false, reason: 'missing_required_fields' };
    }

    const expected = crypto
      .createHash('md5')
      .update(`${transaction_id}${secret}`)
      .digest('hex');

    if (expected !== signature) {
      return { valid: false, reason: 'invalid_signature' };
    }

    if (status === 'chargeback') {
      return {
        valid: true,
        payload: {
          externalTransactionId: transaction_id,
          trackingReference: user_id,
          amountKobo: 0,
          currency,
          status: 'reversed',
          rawPayload: { ...query },
        },
      };
    }

    if (status && status !== 'complete') {
      return { valid: false, reason: 'invalid_status' };
    }

    const revenueUsd = Number.parseFloat(revenue ?? '0');
    const amountKobo = Math.round(revenueUsd * 1500 * 100);

    return {
      valid: true,
      payload: {
        externalTransactionId: transaction_id,
        trackingReference: user_id,
        amountKobo,
        currency: 'NGN',
        status: 'approved',
        rawPayload: { ...query },
      },
    };
  },

  buildEntryUrl(input): string {
    const params = new URLSearchParams({
      appid: config.providers.lootably.appId,
      userid: input.userId,
      s1: input.trackingReference,
    });
    return `${LOOTABLY_ENTRY_URL}?${params.toString()}`;
  },
};