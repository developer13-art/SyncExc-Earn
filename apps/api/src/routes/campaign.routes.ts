import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createCampaignSchema, fundCampaignSchema } from '@syncexc/shared';
import {
  createCampaign,
  listAdvertiserCampaigns,
  getCampaignById,
  initializeCampaignFunding,
} from '../services/campaign.service';
import { getAdvertiserById } from '../services/advertiser.service';

const router = Router();

router.use(requireAuth, requireRole('advertiser'));

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const campaigns = await listAdvertiserCampaigns(req.auth!.sub);
    res.json({ success: true, data: campaigns });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  validate(createCampaignSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const campaign = await createCampaign(req.auth!.sub, req.body);
      res.status(201).json({ success: true, data: campaign });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const campaign = await getCampaignById(req.auth!.sub, req.params.id);
    res.json({ success: true, data: campaign });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/:id/fund',
  validate(fundCampaignSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const advertiser = await getAdvertiserById(req.auth!.sub);
      const result = await initializeCampaignFunding({
        advertiserId: req.auth!.sub,
        campaignId: req.params.id,
        amountKobo: req.body.amountKobo,
        email: advertiser.email,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

export default router;