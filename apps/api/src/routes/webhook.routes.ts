import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';
import { getAdapter } from '../providers';
import {
  processProviderCallback,
  recordRejectedProviderCallback,
} from '../services/conversion.service';
import { verifyAndActivateMembership } from '../services/membership.service';
import { verifyCampaignFunding } from '../services/campaign.service';
import { logger } from '../lib/logger';
import { prisma } from '../db/prisma';

const router = Router();

router.post('/offerwall-me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adapter = getAdapter('offerwall');
    if (!adapter) {
      res.status(500).send('ERROR: Provider unavailable');
      return;
    }

    const verification = adapter.verifyCallback({
      rawBody: req.body,
      signature: req.headers['x-signature'] as string | undefined,
      query: req.query as Record<string, string | undefined>,
    });

    if (!verification.valid || !verification.payload) {
      await recordRejectedProviderCallback({
        providerName: 'offerwall',
        externalTransactionId: typeof req.body?.transId === 'string' ? req.body.transId : undefined,
        trackingReference: typeof req.body?.subId === 'string' ? req.body.subId : undefined,
        reason: verification.reason ?? 'invalid_callback',
        rawPayload: req.body as Record<string, unknown>,
      });
      logger.warn({ reason: verification.reason, ip: req.ip }, 'Rejected Offerwall.me callback');

      if (verification.reason === 'missing_required_fields') {
        res.status(200).send('ERROR: Missing parameters');
        return;
      }
      if (verification.reason === 'invalid_signature' || verification.reason === 'missing_signature') {
        res.status(200).send('ERROR: Signature doesn\'t match');
        return;
      }
      res.status(200).send('ERROR: Invalid callback');
      return;
    }

    await processProviderCallback({
      providerName: 'offerwall',
      externalTransactionId: verification.payload.externalTransactionId,
      trackingReference: verification.payload.trackingReference,
      amountKobo: verification.payload.amountKobo,
      currency: verification.payload.currency,
      status: verification.payload.status,
      rawPayload: verification.payload.rawPayload,
    });

    res.status(200).send('ok');
  } catch (error) {
    logger.error({ err: error }, 'Offerwall.me callback processing error');
    await recordRejectedProviderCallback({
      providerName: 'offerwall',
      externalTransactionId: typeof req.body?.transId === 'string' ? req.body.transId : undefined,
      trackingReference: typeof req.body?.subId === 'string' ? req.body.subId : undefined,
      reason: 'processing_error',
      rawPayload: req.body as Record<string, unknown>,
    }).catch((auditError) => {
      logger.error({ err: auditError }, 'Failed to audit Offerwall.me processing error');
    });
    res.status(200).send('ERROR: Processing failed');
  }
});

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

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body));
    const expected = crypto
      .createHmac('sha512', config.paystack.secretKey)
      .update(rawBody)
      .digest('hex');

    if (expected !== signature) {
      logger.warn('Invalid Paystack webhook signature');
      return res.status(401).json({ success: false });
    }

    const event = (Buffer.isBuffer(req.body)
      ? JSON.parse(rawBody.toString('utf8'))
      : req.body) as { event: string; data: Record<string, unknown> };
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