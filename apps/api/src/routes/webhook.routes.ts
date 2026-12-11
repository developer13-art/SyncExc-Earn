import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';
import { getAdapter } from '../providers';
import { processProviderCallback } from '../services/conversion.service';
import { verifyAndActivateMembership } from '../services/membership.service';
import { verifyCampaignFunding } from '../services/campaign.service';
import { logger } from '../lib/logger';
import { prisma } from '../db/prisma';

const router = Router();

router.post('/providers/:provider', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adapter = getAdapter(req.params.provider);
    if (!adapter) {
      return res.status(404).json({ success: false, error: 'Unknown provider' });
    }

    const verification = adapter.verifyCallback({
      rawBody: req.body,
      signature: req.headers['x-signature'] as string | undefined,
      query: req.query as Record<string, string | undefined>,
    });

    if (!verification.valid || !verification.payload) {
      logger.warn(
        { provider: adapter.name, reason: verification.reason },
        'Invalid provider callback'
      );
      return res.status(400).json({ success: false });
    }

    await processProviderCallback({
      providerName: adapter.name,
      externalTransactionId: verification.payload.externalTransactionId,
      trackingReference: verification.payload.trackingReference,
      amountKobo: verification.payload.amountKobo,
      currency: verification.payload.currency,
      status: verification.payload.status,
      rawPayload: verification.payload.rawPayload,
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.post('/paystack', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = req.headers['x-paystack-signature'] as string | undefined;
    if (!signature) {
      return res.status(401).json({ success: false });
    }

    const expected = crypto
      .createHmac('sha512', config.paystack.secretKey)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (expected !== signature) {
      logger.warn('Invalid Paystack webhook signature');
      return res.status(401).json({ success: false });
    }

    const event = req.body as { event: string; data: Record<string, unknown> };
    const data = event.data;
    const reference = data?.reference as string | undefined;
    if (!reference) {
      return res.json({ success: true });
    }

    const metadata = (data.metadata ?? {}) as { type?: string };

    if (metadata.type === 'membership') {
      await verifyAndActivateMembership(reference);
    } else if (metadata.type === 'campaign_funding') {
      await verifyCampaignFunding(reference);
    }

    res.json({ success: true });
  } catch (error) {
    logger.error({ err: error }, 'Paystack webhook error');
    next(error);
  }
});

router.get('/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, data: { status: 'ok' } });
  } catch {
    res.status(503).json({ success: false });
  }
});

export default router;