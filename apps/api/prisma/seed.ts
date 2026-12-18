import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password';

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

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminPhone = process.env.ADMIN_PHONE?.trim();
  const adminFullName = process.env.ADMIN_FULL_NAME?.trim() || 'Administrator';
  const adminRole = process.env.ADMIN_ROLE?.trim() || 'super_admin';

  if (adminEmail && adminPassword) {
    if (adminPassword.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters');
    if (!adminPhone) throw new Error('ADMIN_PHONE is required when ADMIN_EMAIL and ADMIN_PASSWORD are set');

    const existingByEmail = await prisma.user.findUnique({
      where: { email: adminEmail },
      select: { id: true },
    });
    const existingByPhone = await prisma.user.findUnique({
      where: { phone: adminPhone },
      select: { id: true },
    });
    if (existingByEmail && existingByPhone && existingByEmail.id !== existingByPhone.id) {
      throw new Error('ADMIN_EMAIL and ADMIN_PHONE belong to different existing users');
    }

    const existing = existingByEmail ?? existingByPhone;
    const passwordHash = await hashPassword(adminPassword);
    const freePlan = await prisma.membershipPlan.findUnique({ where: { name: 'free' } });
    if (!freePlan) throw new Error('Free membership plan is required for admin bootstrap');

    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          email: adminEmail,
          phone: adminPhone,
          fullName: adminFullName,
          role: 'admin',
          adminRole,
          accountStatus: 'active',
          emailVerifiedAt: new Date(),
          passwordHash,
        },
      });
    } else {
      await prisma.user.create({
        data: {
          fullName: adminFullName,
          email: adminEmail,
          phone: adminPhone,
          passwordHash,
          country: 'NG',
          role: 'admin',
          adminRole,
          accountStatus: 'active',
          emailVerifiedAt: new Date(),
          referralCode: `ADM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          profile: { create: { notificationPreferences: { email: true, inApp: true, taskUpdates: true } } },
          wallet: { create: {} },
          memberships: { create: { membershipPlanId: freePlan.id, status: 'active' } },
        },
      });
    }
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