import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const LEDGER_ACCOUNTS = [
  { accountCode: '1000', accountName: 'Advertiser Funds', accountType: 'asset' },
  { accountCode: '1100', accountName: 'Provider Receivables', accountType: 'asset' },
  { accountCode: '1110', accountName: 'Offerwall Reward Recovery Receivables', accountType: 'asset' },
  { accountCode: '2000', accountName: 'Pending User Rewards', accountType: 'liability' },
  { accountCode: '2010', accountName: 'Available User Rewards', accountType: 'liability' },
  { accountCode: '2020', accountName: 'Reserved Withdrawals', accountType: 'liability' },
  { accountCode: '2030', accountName: 'Payout Liabilities', accountType: 'liability' },
  { accountCode: '3000', accountName: 'Membership Revenue', accountType: 'revenue' },
  { accountCode: '3010', accountName: 'Platform Operating Revenue', accountType: 'revenue' },
  { accountCode: '4000', accountName: 'Payment Processing Expenses', accountType: 'expense' },
  { accountCode: '4010', accountName: 'Payout Processing Expenses', accountType: 'expense' },
];

const MEMBERSHIP_PLANS = [
  {
    name: 'free',
    monthlyPrice: 0,
    features: {
      taskAccess: 'selected',
      maxTaskRewardNaira: 300,
      support: 'standard',
      analytics: 'basic',
      referral: true,
      withdrawal: true,
    },
  },
  {
    name: 'plus',
    monthlyPrice: 230000,
    features: {
      taskAccess: 'extended',
      support: 'priority',
      analytics: 'advanced',
      referral: true,
      withdrawal: true,
      extendedCampaigns: true,
      maxTaskRewardNaira: 1000,
    },
  },
  {
    name: 'pro',
    monthlyPrice: 450000,
    features: {
      taskAccess: 'premium',
      support: 'priority',
      analytics: 'advanced',
      referral: true,
      withdrawal: true,
      extendedCampaigns: true,
      premiumCampaigns: true,
      maxTaskRewardNaira: null,
    },
  },
];

const SYSTEM_SETTINGS = [
  {
    key: 'withdrawal.minimumKobo',
    value: { amount: 200000 },
  },
  {
    key: 'referral.rewardKobo',
    value: { amount: 50000 },
  },
  {
    key: 'referral.qualifyingTaskCount',
    value: { count: 1 },
  },
  {
    key: 'reward.splitDefault',
    value: { userPercent: 70, platformPercent: 30 },
  },
  {
    key: 'platform.launchStatus',
    value: { status: 'under_development' },
  },
];

async function main(): Promise<void> {
  for (const account of LEDGER_ACCOUNTS) {
    await prisma.ledgerAccount.upsert({
      where: { accountCode: account.accountCode },
      update: {
        accountName: account.accountName,
        accountType: account.accountType,
      },
      create: account,
    });
  }

  for (const plan of MEMBERSHIP_PLANS) {
    await prisma.membershipPlan.upsert({
      where: { name: plan.name },
      update: {
        monthlyPrice: plan.monthlyPrice,
        features: plan.features,
      },
      create: plan,
    });
  }

  for (const setting of SYSTEM_SETTINGS) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
  }

  process.stdout.write('Seed completed successfully\n');
}

main()
  .catch((error) => {
    process.stderr.write(`Seed failed: ${String(error)}\n`);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });