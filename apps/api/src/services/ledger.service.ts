import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma';
import { BadRequestError } from '../middleware/errorHandler';
import { ledgerTransactionReference } from '../lib/helpers';

export interface LedgerLine {
  accountCode: string;
  debitKobo?: number;
  creditKobo?: number;
}

export interface PostTransactionInput {
  transactionType: string;
  description: string;
  sourceReference?: string;
  lines: LedgerLine[];
}

export interface LedgerAccountBalance {
  accountCode: string;
  accountName: string;
  accountType: string;
  debitTotal: number;
  creditTotal: number;
  balance: number;
}

function validateLines(lines: LedgerLine[]): void {
  if (lines.length < 2) {
    throw new BadRequestError('Ledger transaction requires at least two lines');
  }
  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of lines) {
    const debit = line.debitKobo ?? 0;
    const credit = line.creditKobo ?? 0;
    if (debit < 0 || credit < 0) {
      throw new BadRequestError('Ledger line amounts cannot be negative');
    }
    if (debit > 0 && credit > 0) {
      throw new BadRequestError('A ledger line cannot have both debit and credit');
    }
    if (debit === 0 && credit === 0) {
      throw new BadRequestError('A ledger line must have a non-zero amount');
    }
    totalDebit += debit;
    totalCredit += credit;
  }
  if (totalDebit !== totalCredit) {
    throw new BadRequestError(
      `Ledger transaction is unbalanced. Debits=${totalDebit} Credits=${totalCredit}`
    );
  }
  if (!Number.isInteger(totalDebit)) {
    throw new BadRequestError('Ledger amounts must be integer kobo');
  }
}

async function resolveAccountIds(
  tx: Prisma.TransactionClient,
  accountCodes: string[]
): Promise<Map<string, string>> {
  const accounts = await tx.ledgerAccount.findMany({
    where: { accountCode: { in: accountCodes }, status: 'active' },
    select: { id: true, accountCode: true },
  });
  const map = new Map<string, string>();
  for (const account of accounts) {
    map.set(account.accountCode, account.id);
  }
  for (const code of accountCodes) {
    if (!map.has(code)) {
      throw new BadRequestError(`Ledger account not found or inactive: ${code}`);
    }
  }
  return map;
}

export async function postTransaction(input: PostTransactionInput): Promise<string> {
  validateLines(input.lines);

  return prisma.$transaction(async (tx) => {
    const accountCodes = Array.from(new Set(input.lines.map((l) => l.accountCode)));
    const accountMap = await resolveAccountIds(tx, accountCodes);

    const reference = ledgerTransactionReference();

    const transaction = await tx.ledgerTransaction.create({
      data: {
        transactionReference: reference,
        transactionType: input.transactionType,
        description: input.description,
        sourceReference: input.sourceReference,
      },
    });

    await tx.ledgerEntry.createMany({
      data: input.lines.map((line) => ({
        ledgerTransactionId: transaction.id,
        ledgerAccountId: accountMap.get(line.accountCode) as string,
        debitAmount: line.debitKobo ?? 0,
        creditAmount: line.creditKobo ?? 0,
      })),
    });

    return reference;
  });
}

export async function postTransactionWithClient(
  tx: Prisma.TransactionClient,
  input: PostTransactionInput
): Promise<string> {
  validateLines(input.lines);

  const accountCodes = Array.from(new Set(input.lines.map((l) => l.accountCode)));
  const accountMap = await resolveAccountIds(tx, accountCodes);

  const reference = ledgerTransactionReference();

  const transaction = await tx.ledgerTransaction.create({
    data: {
      transactionReference: reference,
      transactionType: input.transactionType,
      description: input.description,
      sourceReference: input.sourceReference,
    },
  });

  await tx.ledgerEntry.createMany({
    data: input.lines.map((line) => ({
      ledgerTransactionId: transaction.id,
      ledgerAccountId: accountMap.get(line.accountCode) as string,
      debitAmount: line.debitKobo ?? 0,
      creditAmount: line.creditKobo ?? 0,
    })),
  });

  return reference;
}

export async function getAccountBalances(): Promise<LedgerAccountBalance[]> {
  const accounts = await prisma.ledgerAccount.findMany({
    orderBy: { accountCode: 'asc' },
    include: { entries: true },
  });

  return accounts.map((account) => {
    let debitTotal = 0;
    let creditTotal = 0;
    for (const entry of account.entries) {
      debitTotal += entry.debitAmount;
      creditTotal += entry.creditAmount;
    }
    const isDebitNormal =
      account.accountType === 'asset' || account.accountType === 'expense';
    const balance = isDebitNormal ? debitTotal - creditTotal : creditTotal - debitTotal;
    return {
      accountCode: account.accountCode,
      accountName: account.accountName,
      accountType: account.accountType,
      debitTotal,
      creditTotal,
      balance,
    };
  });
}

export async function getGlobalTrialBalance(): Promise<{
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
}> {
  const aggregate = await prisma.ledgerEntry.aggregate({
    _sum: { debitAmount: true, creditAmount: true },
  });
  const totalDebit = aggregate._sum.debitAmount ?? 0;
  const totalCredit = aggregate._sum.creditAmount ?? 0;
  return { totalDebit, totalCredit, balanced: totalDebit === totalCredit };
}