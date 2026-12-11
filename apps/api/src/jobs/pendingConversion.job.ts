import { prisma } from '../db/prisma';
import { logger } from '../lib/logger';

const STALE_HOURS = 72;

export async function runPendingConversionJob(): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - STALE_HOURS * 60 * 60 * 1000);

    const stale = await prisma.conversion.findMany({
      where: {
        status: 'reported',
        createdAt: { lt: cutoff },
      },
      take: 100,
    });

    if (stale.length > 0) {
      logger.warn(
        { count: stale.length },
        'Conversions pending review for more than 72 hours'
      );
    }
  } catch (error) {
    logger.error({ err: error }, 'Pending conversion job failed');
  }
}