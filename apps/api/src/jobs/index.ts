import cron from 'node-cron';
import { logger } from '../lib/logger';
import { runMembershipExpiryJob } from './membershipExpiry.job';
import { runPayoutReconcileJob } from './payoutReconcile.job';
import { runPendingConversionJob } from './pendingConversion.job';

let started = false;
const tasks: cron.ScheduledTask[] = [];

export function startJobs(): void {
  if (started) return;
  started = true;

  tasks.push(
    cron.schedule('0 * * * *', () => {
      void runMembershipExpiryJob();
    })
  );

  tasks.push(
    cron.schedule('*/15 * * * *', () => {
      void runPayoutReconcileJob();
    })
  );

  tasks.push(
    cron.schedule('0 */6 * * *', () => {
      void runPendingConversionJob();
    })
  );

  logger.info('Background jobs registered (in-process scheduler)');
}

export function stopJobs(): void {
  for (const task of tasks) {
    task.stop();
  }
  tasks.length = 0;
  started = false;
}