import crypto from 'crypto';
import { REFERENCE_PREFIXES, KOBO_PER_NAIRA } from '@syncexc/shared';

export function generateReference(prefix: string): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

export function taskAttemptReference(): string {
  return generateReference(REFERENCE_PREFIXES.TASK_ATTEMPT);
}

export function conversionReference(): string {
  return generateReference(REFERENCE_PREFIXES.CONVERSION);
}

export function ledgerTransactionReference(): string {
  return generateReference(REFERENCE_PREFIXES.LEDGER_TX);
}

export function withdrawalReference(): string {
  return generateReference(REFERENCE_PREFIXES.WITHDRAWAL);
}

export function membershipPaymentReference(): string {
  return generateReference(REFERENCE_PREFIXES.MEMBERSHIP_PAYMENT);
}

export function campaignFundingReference(): string {
  return generateReference(REFERENCE_PREFIXES.CAMPAIGN_FUNDING);
}

export function referralRewardReference(): string {
  return generateReference(REFERENCE_PREFIXES.REFERRAL_REWARD);
}

export function nairaToKobo(naira: number): number {
  return Math.round(naira * KOBO_PER_NAIRA);
}

export function koboToNaira(kobo: number): number {
  return kobo / KOBO_PER_NAIRA;
}

export function maskAccountNumber(accountNumber: string): string {
  if (accountNumber.length < 4) return '****';
  const last4 = accountNumber.slice(-4);
  return `******${last4}`;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}