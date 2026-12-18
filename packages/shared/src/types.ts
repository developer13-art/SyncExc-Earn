import type {
  MembershipTier,
  AccountStatus,
  TaskAttemptStatus,
  ConversionStatus,
  RewardStatus,
  WithdrawalStatus,
  TaskCategory,
  ProviderType,
  ProviderIntegrationType,
  CampaignStatus,
  SupportTicketStatus,
  AdminRole,
} from './constants';

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  accountStatus: AccountStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  membershipTier: MembershipTier;
  role: 'user' | 'advertiser' | 'admin';
  adminRole?: AdminRole;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface TaskSummary {
  id: string;
  title: string;
  category: TaskCategory;
  providerName: string | null;
  rewardKobo: number;
  membershipEligibility: MembershipTier[];
  countryEligibility: string[];
  deviceEligibility: string[];
  estimatedMinutes: number | null;
  status: string;
}

export interface TaskDetail extends TaskSummary {
  description: string;
  requirements: Record<string, unknown> | null;
  startsAt: string | null;
  expiresAt: string | null;
}

export interface TaskAttemptSummary {
  id: string;
  taskId: string;
  taskTitle: string;
  providerName: string | null;
  trackingReference: string;
  status: TaskAttemptStatus;
  rewardKobo: number | null;
  startedAt: string;
  completedAt: string | null;
}

export interface ConversionSummary {
  id: string;
  externalTransactionId: string;
  userRewardKobo: number;
  platformMarginKobo: number;
  status: ConversionStatus;
  conversionTimestamp: string;
}

export interface WalletSummary {
  pendingKobo: number;
  availableKobo: number;
  reservedKobo: number;
  withdrawnKobo: number;
  reversedKobo: number;
  lifetimeApprovedKobo: number;
  currency: string;
}

export interface WalletTransaction {
  id: string;
  reference: string;
  type: string;
  description: string;
  amountKobo: number;
  direction: 'credit' | 'debit';
  status: RewardStatus | 'n/a';
  createdAt: string;
}

export interface BankAccountSummary {
  id: string;
  bankCode: string;
  bankName: string;
  accountNumberMasked: string;
  accountName: string;
  verificationStatus: string;
  isDefault: boolean;
}

export interface WithdrawalSummary {
  id: string;
  reference: string;
  amountKobo: number;
  feeKobo: number;
  status: WithdrawalStatus;
  bankName: string;
  accountNumberMasked: string;
  requestedAt: string;
  processedAt: string | null;
  failureReason: string | null;
}

export interface MembershipPlanSummary {
  id: string;
  name: MembershipTier;
  monthlyPriceKobo: number;
  currency: string;
  features: Record<string, unknown>;
}

export interface CurrentMembership {
  id: string | null;
  tier: MembershipTier;
  status: string;
  startsAt: string | null;
  expiresAt: string | null;
}

export interface MembershipPaymentSummary {
  id: string;
  reference: string;
  amountKobo: number;
  status: string;
  createdAt: string;
}

export interface ReferralStats {
  totalInvited: number;
  qualified: number;
  pending: number;
  totalEarnedKobo: number;
  referralCode: string;
  referralLink: string;
}

export interface ReferralEntry {
  id: string;
  referredEmailMasked: string;
  status: string;
  rewardKobo: number | null;
  createdAt: string;
}

export interface ProviderSummary {
  id: string;
  name: string;
  providerType: ProviderType;
  integrationType: ProviderIntegrationType;
  status: string;
  supportedCountries: string[];
}

export interface CampaignSummary {
  id: string;
  title: string;
  status: CampaignStatus;
  rewardKobo: number;
  advertiserCostKobo: number;
  budgetKobo: number;
  spentKobo: number;
  remainingKobo: number;
  startsAt: string | null;
  endsAt: string | null;
  conversionsApproved: number;
}

export interface AdvertiserDashboardSummary {
  totalFundedKobo: number;
  totalSpentKobo: number;
  activeCampaigns: number;
  completedCampaigns: number;
  totalConversions: number;
  pendingConversions: number;
  approvedConversions: number;
  rejectedConversions: number;
}

export interface SupportTicketSummary {
  id: string;
  category: string;
  subject: string;
  status: SupportTicketStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SupportMessageSummary {
  id: string;
  senderRole: 'user' | 'support' | 'admin';
  body: string;
  createdAt: string;
}

export interface NotificationSummary {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface AdminOverviewMetrics {
  totalUsers: number;
  activeUsers: number;
  newRegistrationsToday: number;
  freeMembers: number;
  plusMembers: number;
  proMembers: number;
  totalTaskAttempts: number;
  approvedConversions: number;
  pendingConversions: number;
  rejectedConversions: number;
  totalUserRewardsKobo: number;
  availableLiabilityKobo: number;
  pendingWithdrawals: number;
  successfulPayoutsKobo: number;
  activeCampaigns: number;
  advertiserFundsKobo: number;
  providerRevenueKobo: number;
}