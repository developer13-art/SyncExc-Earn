import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { getReferralStats, listReferrals } from '../services/referral.service';

const router = Router();

router.use(requireAuth);

router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await getReferralStats(req.auth!.sub);
    res.json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await listReferrals(req.auth!.sub);
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
});

export default router;