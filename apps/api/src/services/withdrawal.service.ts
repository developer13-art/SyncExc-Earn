import axios from 'axios';
import { prisma } from '../db/prisma';
import {
  LEDGER_ACCOUNT_CODES,
  MIN_WITHDRAWAL_KOBO,
} from '@syncexc/shared';
import type { WithdrawalSummary, BankAccountSummary } from '@syncexc/shared';
import {
  AppError,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../middleware/errorHandler';
import { paystack, type PaystackBank } from '../lib/paystack';
import { withdrawalReference, maskAccountNumber } from '../lib/helpers';
import { postTransaction, postTransactionWithClient } from './ledger.service';
import { notifyUser } from './notification.service';
import { recordAudit } from './audit.service';
import { getAvailableBalanceKobo } from './wallet.service';
import { logger } from '../lib/logger';

export async function listBankAccounts(userId: string): Promise<BankAccountSummary[]> {
  const accounts = await prisma.bankAccount.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
  return accounts.map((a) => ({
    id: a.id,
    bankCode: a.bankCode,
    bankName: a.bankName,
    accountNumberMasked: a.accountNumberMasked,
    accountName: a.accountName,
    verificationStatus: a.verificationStatus,
    isDefault: a.isDefault,
  }));
}

export async function listNigerianBanks(): Promise<PaystackBank[]> {
  const banks = await paystack.listBanks('NGN');
  return banks
    .filter((bank) => bank.active === true && bank.is_deleted === false && bank.type?.toLowerCase() === 'nuban')
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function resolveBankAccount(input: {
  bankCode: string;
  accountNumber: string;
}): Promise<{ bankCode: string; bankName: string; accountName: string }> {
  if (!/^\d{10}$/.test(input.accountNumber)) {
    throw new BadRequestError('Enter a valid 10-digit account number');
  }
  const banks = await listNigerianBanks();
  const bank = banks.find((candidate) => candidate.code === input.bankCode);
  if (!bank) throw new BadRequestError('Select a valid Nigerian bank');

  try {
    const resolved = await paystack.resolveAccount({
      accountNumber: input.accountNumber,
      bankCode: input.bankCode,
    });
    if (!resolved.account_name?.trim()) {
      throw new BadRequestError('Paystack returned no account name for this bank account.');
    }
    return { bankCode: bank.code, bankName: bank.name, accountName: resolved.account_name };
  } catch (error) {
    if (error instanceof BadRequestError) throw error;
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    const providerMessage = axios.isAxiosError(error) && typeof error.response?.data?.message === 'string'
      ? error.response.data.message
      : undefined;
    logger.warn({ bankCode: input.bankCode, status, providerMessage }, 'Paystack account resolution failed');

    if (status === 401 || status === 403) {
      throw new AppError(503, 'BANK_VERIFICATION_UNAVAILABLE', 'Paystack rejected bank verification. Check that the API service has a valid live Paystack secret key.');
    }
    if (status === 400) {
      throw new BadRequestError('Paystack could not match this account number to the selected bank. Check the details or try another active bank.');
    }
    throw new AppError(502, 'BANK_VERIFICATION_UNAVAILABLE', 'The bank verification service is temporarily unavailable. Please try again.');
  }
}

export async function addBankAccount(input: {
  userId: string;
  bankCode: string;
  accountNumber: string;
}): Promise<BankAccountSummary> {
  const existing = await prisma.bankAccount.findFirst({
    where: { userId: input.userId, accountNumberMasked: maskAccountNumber(input.accountNumber) },
  });
  if (existing) throw new BadRequestError('Bank account already added');

  const resolved = await resolveBankAccount({
    accountNumber: input.accountNumber,
    bankCode: input.bankCode,
  });

  const recipient = await paystack.createTransferRecipient({
    name: resolved.accountName,
    accountNumber: input.accountNumber,
    bankCode: input.bankCode,
  });

  const count = await prisma.bankAccount.count({ where: { userId: input.userId } });

  const account = await prisma.bankAccount.create({
    data: {
      userId: input.userId,
      bankCode: input.bankCode,
      bankName: resolved.bankName,
      accountNumberEncrypted: input.accountNumber,
      accountNumberMasked: maskAccountNumber(input.accountNumber),
      accountName: resolved.accountName,
      recipientCode: recipient.recipient_code,
      verificationStatus: 'verified',
      isDefault: count === 0,
    },
  });

  return {
    id: account.id,
    bankCode: account.bankCode,
    bankName: account.bankName,
    accountNumberMasked: account.accountNumberMasked,
    accountName: account.accountName,
    verificationStatus: account.verificationStatus,
    isDefault: account.isDefault,
  };
}

export async function removeBankAccount(userId: string, bankAccountId: string): Promise<void> {
  const account = await prisma.bankAccount.findFirst({
    where: { id: bankAccountId, userId },
  });
  if (!account) throw new NotFoundError('Bank account not found');

  const activeWithdrawal = await prisma.withdrawal.findFirst({
    where: {
      bankAccountId,
      status: { in: ['requested', 'under_review', 'processing'] },
    },
  });
  if (activeWithdrawal) {
    throw new BadRequestError('Cannot remove bank account with pending withdrawal');
  }

  await prisma.bankAccount.delete({ where: { id: bankAccountId } });
}

export async function requestWithdrawal(input: {
  userId: string;
  bankAccountId: string;
  amountKobo: number;
}): Promise<WithdrawalSummary> {
  if (input.amountKobo < MIN_WITHDRAWAL_KOBO) {
    throw new BadRequestError(`Minimum withdrawal is ${MIN_WITHDRAWAL_KOBO / 100} NGN`);
  }

  const account = await prisma.bankAccount.findFirst({
    where: { id: input.bankAccountId, userId: input.userId },
  });
  if (!account) throw new NotFoundError('Bank account not found');
  if (account.verificationStatus !== 'verified') {
    throw new BadRequestError('Bank account is not verified');
  }

  const available = await getAvailableBalanceKobo(input.userId);
  if (available < input.amountKobo) {
    throw new BadRequestError('Insufficient available balance');
  }

  const reference = withdrawalReference();

  const withdrawal = await prisma.$transaction(async (tx) => {
    const availableRewards = await tx.rewardRecord.findMany({
      where: { userId: input.userId, rewardStatus: 'available' },
      orderBy: { createdAt: 'asc' },
    });

    let remaining = input.amountKobo;
    for (const reward of availableRewards) {
      if (remaining <= 0) break;
      if (reward.amount <= remaining) {
        const reserved = await tx.rewardRecord.updateMany({
          where: { id: reward.id, rewardStatus: 'available' },
          data: { rewardStatus: 'reserved' },
        });
        if (reserved.count === 1) remaining -= reward.amount;
      }
    }

    if (remaining > 0) {
      throw new BadRequestError('Insufficient available rewards');
    }

    const created = await tx.withdrawal.create({
      data: {
        userId: input.userId,
        bankAccountId: input.bankAccountId,
        withdrawalReference: reference,
        amount: input.amountKobo,
        fee: 0,
        status: 'requested',
      },
    });

    await postTransactionWithClient(tx, {
      transactionType: 'withdrawal.requested',
      description: 'Withdrawal requested',
      sourceReference: reference,
      lines: [
        {
          accountCode: LEDGER_ACCOUNT_CODES.AVAILABLE_USER_REWARDS,
          debitKobo: input.amountKobo,
        },
        {
          accountCode: LEDGER_ACCOUNT_CODES.RESERVED_WITHDRAWALS,
          creditKobo: input.amountKobo,
        },
      ],
    });

    return created;
  });

  await notifyUser({
    userId: input.userId,
    type: 'withdrawal',
    title: 'Withdrawal requested',
    body: `Your withdrawal of ${(input.amountKobo / 100).toFixed(2)} NGN is being processed.`,
  });

  await recordAudit({
    actorUserId: input.userId,
    action: 'withdrawal.requested',
    affectedRecord: withdrawal.id,
    metadata: { amountKobo: input.amountKobo, reference },
  });

  return {
    id: withdrawal.id,
    reference: withdrawal.withdrawalReference,
    amountKobo: withdrawal.amount,
    feeKobo: withdrawal.fee,
    status: withdrawal.status as WithdrawalSummary['status'],
    bankName: account.bankName,
    accountNumberMasked: account.accountNumberMasked,
    requestedAt: withdrawal.requestedAt.toISOString(),
    processedAt: null,
    failureReason: null,
  };
}

export async function listUserWithdrawals(userId: string): Promise<WithdrawalSummary[]> {
  const items = await prisma.withdrawal.findMany({
    where: { userId },
    include: { bankAccount: true },
    orderBy: { requestedAt: 'desc' },
    take: 100,
  });
  return items.map((w) => ({
    id: w.id,
    reference: w.withdrawalReference,
    amountKobo: w.amount,
    feeKobo: w.fee,
    status: w.status as WithdrawalSummary['status'],
    bankName: w.bankAccount.bankName,
    accountNumberMasked: w.bankAccount.accountNumberMasked,
    requestedAt: w.requestedAt.toISOString(),
    processedAt: w.processedAt ? w.processedAt.toISOString() : null,
    failureReason: w.failureReason,
  }));
}

export async function processWithdrawalPayout(
  withdrawalId: string,
  adminUserId: string
): Promise<void> {
  const withdrawal = await prisma.withdrawal.findUnique({
    where: { id: withdrawalId },
    include: { bankAccount: true, user: true },
  });
  if (!withdrawal) throw new NotFoundError('Withdrawal not found');
  if (withdrawal.status !== 'requested' && withdrawal.status !== 'under_review') {
    throw new BadRequestError('Withdrawal is not in a payable state');
  }
  if (!withdrawal.bankAccount.recipientCode) {
    throw new BadRequestError('Bank account is missing Paystack recipient code');
  }

  await prisma.withdrawal.update({
    where: { id: withdrawal.id },
    data: { status: 'processing' },
  });

  try {
    const transfer = await paystack.initiateTransfer({
      amountKobo: withdrawal.amount,
      recipientCode: withdrawal.bankAccount.recipientCode,
      reference: withdrawal.withdrawalReference,
      reason: 'SyncExc Earn withdrawal',
    });

    await prisma.$transaction(async (tx) => {
      await tx.withdrawal.update({
        where: { id: withdrawal.id },
        data: {
          payoutProviderReference: transfer.transfer_code,
          status: transfer.status === 'success' ? 'successful' : 'processing',
          processedAt: transfer.status === 'success' ? new Date() : null,
        },
      });

      if (transfer.status === 'success') {
        await settleWithdrawal(tx, withdrawal.id, withdrawal.amount);
      }
    });

    await recordAudit({
      actorUserId: adminUserId,
      action: 'withdrawal.processed',
      affectedRecord: withdrawal.id,
      metadata: { reference: withdrawal.withdrawalReference },
    });
  } catch (error) {
    logger.error({ err: error, withdrawalId }, 'Paystack transfer failed');
    await prisma.$transaction(async (tx) => {
      await tx.withdrawal.update({
        where: { id: withdrawal.id },
        data: {
          status: 'failed',
          failureReason: 'Payout provider rejected the transfer',
          processedAt: new Date(),
        },
      });

      await tx.rewardRecord.updateMany({
        where: { userId: withdrawal.userId, rewardStatus: 'reserved' },
        data: { rewardStatus: 'available' },
      });

      await postTransactionWithClient(tx, {
        transactionType: 'withdrawal.failed_release',
        description: 'Withdrawal failed and funds released',
        sourceReference: withdrawal.withdrawalReference,
        lines: [
          {
            accountCode: LEDGER_ACCOUNT_CODES.RESERVED_WITHDRAWALS,
            debitKobo: withdrawal.amount,
          },
          {
            accountCode: LEDGER_ACCOUNT_CODES.AVAILABLE_USER_REWARDS,
            creditKobo: withdrawal.amount,
          },
        ],
      });
    });

    await notifyUser({
      userId: withdrawal.userId,
      type: 'withdrawal',
      title: 'Withdrawal failed',
      body: 'Your withdrawal could not be completed and funds were released back to your wallet.',
    });
  }
}

async function settleWithdrawal(
  tx: any,
  withdrawalId: string,
  amount: number
): Promise<void> {
  const withdrawal = await tx.withdrawal.findUnique({ where: { id: withdrawalId } });
  if (!withdrawal) return;

  await tx.rewardRecord.updateMany({
    where: { userId: withdrawal.userId, rewardStatus: 'reserved' },
    data: { rewardStatus: 'withdrawn' },
  });

  await postTransactionWithClient(tx, {
    transactionType: 'withdrawal.settled',
    description: 'Withdrawal settled',
    sourceReference: withdrawal.withdrawalReference,
    lines: [
      {
        accountCode: LEDGER_ACCOUNT_CODES.RESERVED_WITHDRAWALS,
        debitKobo: amount,
      },
      {
        accountCode: LEDGER_ACCOUNT_CODES.PAYOUT_LIABILITIES,
        creditKobo: amount,
      },
    ],
  });

  await notifyUser({
    userId: withdrawal.userId,
    type: 'withdrawal',
    title: 'Withdrawal successful',
    body: `Your withdrawal of ${(amount / 100).toFixed(2)} NGN was successful.`,
  });
}

export async function listWithdrawalsForAdmin(input: {
  page: number;
  pageSize: number;
  status?: string;
}): Promise<{ items: any[]; total: number }> {
  const where: Record<string, unknown> = {};
  if (input.status) where.status = input.status;

  const [items, total] = await Promise.all([
    prisma.withdrawal.findMany({
      where,
      include: { user: true, bankAccount: true },
      orderBy: { requestedAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
    }),
    prisma.withdrawal.count({ where }),
  ]);

  return {
    items: items.map((w) => ({
      id: w.id,
      reference: w.withdrawalReference,
      userEmail: w.user.email,
      amountKobo: w.amount,
      feeKobo: w.fee,
      status: w.status,
      bankName: w.bankAccount.bankName,
      accountNumberMasked: w.bankAccount.accountNumberMasked,
      requestedAt: w.requestedAt.toISOString(),
      processedAt: w.processedAt ? w.processedAt.toISOString() : null,
    })),
    total,
  };
}