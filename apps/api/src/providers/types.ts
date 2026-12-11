export type ProviderName = 'cpx' | 'bitlabs' | 'lootably' | 'offerwall';

export interface ProviderCallbackPayload {
  externalTransactionId: string;
  trackingReference: string;
  amountKobo: number;
  currency: string;
  status: 'approved' | 'reversed';
  rawPayload: Record<string, unknown>;
}

export interface ProviderVerificationResult {
  valid: boolean;
  reason?: string;
  payload?: ProviderCallbackPayload;
}

export interface ProviderAdapter {
  name: ProviderName;
  verifyCallback(input: {
    rawBody: unknown;
    signature?: string;
    query: Record<string, string | undefined>;
  }): ProviderVerificationResult;
  buildEntryUrl(input: { trackingReference: string; userId: string }): string;
}