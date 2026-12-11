import { expireStaleMemberships } from '../services/membership.service';
import { logger } from '../lib/logger';

export async function runMembershipExpiryJob(): Promise<void> {
  try {
    const expired = await expireStaleMemberships();
    if (expired > 0) {
      logger.info({ expired }, 'Membership expiry job completed');
    }
  } catch (error) {
    logger.error({ err: error }, 'Membership expiry job failed');
  }
}