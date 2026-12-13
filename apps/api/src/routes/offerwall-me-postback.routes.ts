import { Router, Request, Response } from 'express';
import { parseAndVerifyOfferwallCallback } from '../providers/offerwall-me.callback';
import {
  recordOfferwallMeCallback,
  recordOfferwallMeRejectedCallback,
} from '../services/offerwall-me.service';
import { logger } from '../lib/logger';

const router = Router();

router.post('/offerwall-me', async (req: Request, res: Response) => {
  const parsed = parseAndVerifyOfferwallCallback(req.body);
  if (!parsed.valid) {
    const unavailable = parsed.reason === 'provider_not_configured';
    const body = parsed.reason === 'missing_required_parameters'
      ? 'ERROR: Missing parameters'
      : parsed.reason.includes('signature')
        ? 'ERROR: Signature doesn\'t match'
        : 'ERROR: Invalid postback';
    await recordOfferwallMeRejectedCallback({
      payload: req.body,
      reason: parsed.reason,
      signatureStatus: unavailable ? 'unavailable' : parsed.reason.includes('signature') ? 'invalid' : 'missing',
      httpResponse: unavailable ? '503' : '200',
    }).catch((error) => {
      logger.error({ err: error }, 'Could not persist rejected Offerwall.me callback');
    });
    res.status(unavailable ? 503 : 200).type('text/plain').send(
      unavailable ? 'ERROR: Provider unavailable' : body
    );
    return;
  }

  try {
    const result = await recordOfferwallMeCallback(parsed.callback);
    if (result.reason?.startsWith('retryable_reversal_')) {
      res.status(503).type('text/plain').send('ERROR: Original transaction not found');
      return;
    }
    res.status(200).type('text/plain').send(result.processed ? 'ok' : `ERROR: ${result.reason ?? 'Callback rejected'}`);
  } catch (error) {
    logger.error({ err: error, transactionId: parsed.callback.transId }, 'Offerwall.me postback failed');
    res.status(503).type('text/plain').send('ERROR: Processing failed');
  }
});

export default router;