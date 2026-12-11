import { prisma } from '../db/prisma';
import { paystack } from '../lib/paystack';
import { logger } from '../lib/logger';

export async function runPayoutReconcileJob(): Promise<void> {
  try {
    const inFlight = await prisma.withdrawal.findMany({
      where: { status: 'processing' },
      take: 50,
    });

    for (const withdrawal of inFlight) {
      try {
        const verified = await paystack.verifyTransfer(withdrawal.withdrawalReference);
        if (verified.status === 'success') {
          await prisma.withdrawal.update({
            where: { id: withdrawal.id },
            data: {
              status: 'successful',
              processedAt: new Date(),
            },
          });
        } else if (verified.status === 'failed' || verified.status === 'reversed') {
          await prisma.withdrawal.update({
            where: { id: withdrawal.id },
            data: {
              status: 'failed',
              failureReason: `Payout provider reported status: ${verified.status}`,
              processedAt: new Date(),
            },
          });
        }
      } catch (error) {
        logger.warn(
          { err: error, reference: withdrawal.withdrawalReference },
          'Payout reconciliation verify failed'
        );
      }
    }
  } catch (error) {
    logger.error({ err: error }, 'Payout reconcile job failed');
  }
}