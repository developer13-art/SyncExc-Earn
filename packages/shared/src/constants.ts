export const KOBO_PER_NAIRA = 100;

export const MIN_WITHDRAWAL_KOBO = 2000 * KOBO_PER_NAIRA;

export const DEFAULT_CURRENCY = 'NGN';

export const DEFAULT_COUNTRY = 'NG';

export const MEMBERSHIP_TIERS = ['free', 'plus', 'pro'] as const;
export type MembershipTier = (typeof MEMBERSHIP_TIERS)[number];

export const ACCOUNT_STATUSES = ['active', 'suspended', 'closed'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const TASK_ATTEMPT_STATUSES = [
  'started',
  'submitted',
  'pending_verification',
  'approved',
  'rejected',
  'reversed',
  'expired',
  'cancelled',
] as const;
export type TaskAttemptStatus = (typeof TASK_ATTEMPT_STATUSES)[number];

export const CONVERSION_STATUSES = [
  'reported',
  'approved',
  'rejected',
  'reversed',
] as const;
export type ConversionStatus = (typeof CONVERSION_STATUSES)[number];

export const REWARD_STATUSES = [
  'pending',
  'available',
  'reserved',
  'withdrawn',
  'rejected',
  'reversed',
] as const;
export type RewardStatus = (typeof REWARD_STATUSES)[number];

export const WITHDRAWAL_STATUSES = [
  'requested',
  'under_review',
  'processing',
  'successful',
  'failed',
  'cancelled',
] as const;
export type WithdrawalStatus = (typeof WITHDRAWAL_STATUSES)[number];

export const TASK_CATEGORIES = [
  'survey',
  'offerwall',
  'app_testing',
  'microtask',
  'direct',
] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const PROVIDER_TYPES = [
  'survey',
  'offerwall',
  'microtask',
  'direct',
] as const;
export type ProviderType = (typeof PROVIDER_TYPES)[number];

export const PROVIDER_INTEGRATION_TYPES = [
  'hosted',
  'embedded',
  'api',
  'sdk',
] as const;
export type ProviderIntegrationType = (typeof PROVIDER_INTEGRATION_TYPES)[number];

export const CAMPAIGN_STATUSES = [
  'draft',
  'pending_review',
  'active',
  'paused',
  'completed',
  'rejected',
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const SUPPORT_TICKET_STATUSES = [
  'open',
  'in_progress',
  'resolved',
  'closed',
] as const;
export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

export const ADMIN_ROLES = [
  'super_admin',
  'operations_admin',
  'finance_admin',
  'support_admin',
  'campaign_manager',
  'provider_manager',
  'fraud_officer',
  'reporting_admin',
] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const LEDGER_ACCOUNT_CODES = {
  ADVERTISER_FUNDS: '1000',
  PROVIDER_RECEIVABLES: '1100',
  OFFERWALL_RECOVERY_RECEIVABLES: '1110',
  PENDING_USER_REWARDS: '2000',
  AVAILABLE_USER_REWARDS: '2010',
  RESERVED_WITHDRAWALS: '2020',
  PAYOUT_LIABILITIES: '2030',
  MEMBERSHIP_REVENUE: '3000',
  PLATFORM_OPERATING_REVENUE: '3010',
  PAYMENT_PROCESSING_EXPENSE: '4000',
  PAYOUT_PROCESSING_EXPENSE: '4010',
} as const;

export const REFERENCE_PREFIXES = {
  TASK_ATTEMPT: 'TA',
  CONVERSION: 'CV',
  LEDGER_TX: 'LT',
  WITHDRAWAL: 'WD',
  MEMBERSHIP_PAYMENT: 'MP',
  CAMPAIGN_FUNDING: 'CF',
  REFERRAL_REWARD: 'RR',
} as const;