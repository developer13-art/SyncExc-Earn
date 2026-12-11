import crypto from 'crypto';
import { config } from '../config';
import type {
  ProviderAdapter,
  ProviderVerificationResult,
} from './types';

const BITLABS_ENTRY_URL = 'https://web.bitlabs.ai/';

export const bitlabsAdapter: ProviderAdapter = {
  name: 'bitlabs',

  verifyCallback(input): ProviderVerificationResult {
    const secret = config.providers.bitlabs.secret;
    const appId = config.providers.bitlabs.appId;

    if (!secret || !appId) {
      return { valid: false, reason: 'provider_not_configured' };
    }

    const body = input.rawBody as Record<string, unknown> | undefined;
    if (!body) return { valid: false, reason: 'empty_body' };

    const signature = input.signature ?? (body.signature as string | undefined);
    if (!signature) return { valid: false, reason: 'missing_signature' };

    const { signature: _drop, ...rest } = body;
    const sortedKeys = Object.keys(rest).sort();
    const payloadString = sortedKeys.map((k) => `${k}=${String(rest[k])}`).join('&');
    const expected = crypto
      .createHmac('sha256', secret)
      .update(payloadString)
      .digest('hex');

    if (expected !== signature) {
      return { valid: false, reason: 'invalid_signature' };
    }

    const status = body.type as string | undefined;
    const txId = body.tx_id as string | undefined;
    const userId = body.user_id as string | undefined;
    const value = body.value as number | undefined;
    const currency = (body.currency as string | undefined) ?? 'USD';

    if (!status || !txId || !userId) {
      return { valid: false, reason: 'missing_required_fields' };
    }

    if (status === 'reversal') {
      return {
        valid: true,
        payload: {
          externalTransactionId: txId,
          trackingReference: userId,
          amountKobo: 0,
          currency,
          status: 'reversed',
          rawPayload: body,
        },
      };
    }

    if (status !== 'complete') {
      return { valid: false, reason: 'invalid_status' };
    }

    const valueUsd = Number(value ?? 0);
    const nairaEstimate = Math.round(valueUsd * 1500 * 100);

    return {
      valid: true,
      payload: {
        externalTransactionId: txId,
        trackingReference: userId,
        amountKobo: nairaEstimate,
        currency: 'NGN',
        status: 'approved',
        rawPayload: body,
      },
    };
  },

  buildEntryUrl(input): string {
    const params = new URLSearchParams({
      token: config.providers.bitlabs.appId,
      uid: input.userId,
      src: input.trackingReference,
    });
    return `${BITLABS_ENTRY_URL}?${params.toString()}`;
  },
};