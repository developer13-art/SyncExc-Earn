import crypto from 'crypto';
import { config } from '../config';
import type {
  ProviderAdapter,
  ProviderVerificationResult,
} from './types';

const CPX_ENTRY_URL = 'https://offers.cpx-research.com/index.php';

function computeHash(secureHash: string, transactionId: string): string {
  return crypto.createHash('md5').update(`${transactionId}-${secureHash}`).digest('hex');
}

export const cpxAdapter: ProviderAdapter = {
  name: 'cpx',

  verifyCallback(input): ProviderVerificationResult {
    const secureHash = config.providers.cpx.secureHash;
    const appId = config.providers.cpx.appId;

    if (!secureHash || !appId) {
      return { valid: false, reason: 'provider_not_configured' };
    }

    const body = input.rawBody as Record<string, string> | undefined;
    if (!body) return { valid: false, reason: 'empty_body' };

    const status = body.status;
    const transactionId = body.trans_id;
    const userId = body.user_id;
    const amountLocal = body.amount_local;
    const amountUsd = body.amount_usd;
    const hash = body.hash;
    const ipClick = body.ip_click;

    if (!status || !transactionId || !userId || !hash) {
      return { valid: false, reason: 'missing_required_fields' };
    }

    const expectedHash = computeHash(secureHash, transactionId);
    if (expectedHash.toLowerCase() !== hash.toLowerCase()) {
      return { valid: false, reason: 'invalid_hash' };
    }

    if (status !== '1' && status !== '2') {
      return { valid: false, reason: 'invalid_status' };
    }

    if (status === '2') {
      return {
        valid: true,
        payload: {
          externalTransactionId: transactionId,
          trackingReference: userId,
          amountKobo: 0,
          currency: 'NGN',
          status: 'reversed',
          rawPayload: body,
        },
      };
    }

    const amountNaira = Number.parseFloat(amountLocal ?? '0');
    const amountKobo = Math.round(amountNaira * 100);

    return {
      valid: true,
      payload: {
        externalTransactionId: transactionId,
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
      app_id: config.providers.cpx.appId,
      ext_user_id: input.userId,
      subid_1: input.trackingReference,
    });
    return `${CPX_ENTRY_URL}?${params.toString()}`;
  },
};