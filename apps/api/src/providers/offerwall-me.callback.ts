import crypto from 'crypto';
import { config } from '../config';
import type { OfferwallCallback } from '../services/offerwall-me.service';

export type OfferwallCallbackParseResult =
  | { valid: true; callback: OfferwallCallback }
  | { valid: false; reason: string };

function valueAsString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

export function parseAndVerifyOfferwallCallback(input: unknown): OfferwallCallbackParseResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, reason: 'invalid_body' };
  }
  if (!config.offerwallMe.secretKey) return { valid: false, reason: 'provider_not_configured' };
  const body = input as Record<string, unknown>;
  const subId = valueAsString(body.subId);
  const transId = valueAsString(body.transId);
  const reward = valueAsString(body.reward);
  const status = valueAsString(body.status);
  const signature = valueAsString(body.signature);
  const offerName = valueAsString(body.offer_name);
  const offerType = valueAsString(body.offer_type);
  const rewardName = valueAsString(body.reward_name);
  const rewardValue = valueAsString(body.reward_value);
  const payout = valueAsString(body.payout);
  const userIp = valueAsString(body.userIp);
  const country = valueAsString(body.country);

  if (!subId || !transId || !reward || !status || !signature || !offerName || !offerType || !rewardName) {
    return { valid: false, reason: 'missing_required_parameters' };
  }
  if (subId.length > 128 || transId.length > 255 || offerName.length > 500 || reward.length > 32) {
    return { valid: false, reason: 'parameter_too_long' };
  }
  if (status !== '1' && status !== '2') return { valid: false, reason: 'unsupported_status' };
  if (!/^[a-f0-9]{32}$/i.test(signature)) return { valid: false, reason: 'invalid_signature_format' };

  const expected = crypto
    .createHash('md5')
    .update(`${subId}${transId}${reward}${config.offerwallMe.secretKey}`, 'utf8')
    .digest();
  const actual = Buffer.from(signature, 'hex');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(expected, actual)) {
    return { valid: false, reason: 'invalid_signature' };
  }

  return {
    valid: true,
    callback: {
      subId,
      transId,
      offerName,
      offerType,
      reward,
      rewardName,
      ...(rewardValue !== undefined ? { rewardValue } : {}),
      ...(payout !== undefined ? { payout } : {}),
      ...(userIp !== undefined ? { userIp } : {}),
      ...(country !== undefined ? { country } : {}),
      status,
      signature,
    },
  };
}
