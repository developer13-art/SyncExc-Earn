import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { checkoutMembershipSchema } from '@syncexc/shared';
import {
  listPlans,
  getCurrentMembership,
  listPaymentHistory,
  initializeCheckout,
  verifyAndActivateMembership,
  cancelMembership,
} from '../services/membership.service';
import { getUserById } from '../services/user.service';

const router = Router();

router.get('/plans', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const plans = await listPlans();
    res.json({ success: true, data: plans });
  } catch (error) {
    next(error);
  }
});

router.use(requireAuth);

router.get('/current', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const current = await getCurrentMembership(req.auth!.sub);
    res.json({ success: true, data: current });
  } catch (error) {
    next(error);
  }
});

router.get('/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const history = await listPaymentHistory(req.auth!.sub);
    res.json({ success: true, data: history });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/checkout',
  validate(checkoutMembershipSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await getUserById(req.auth!.sub);
      const result = await initializeCheckout({
        userId: req.auth!.sub,
        email: user.email,
        planName: req.body.planName,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

router.post('/verify/:reference', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await verifyAndActivateMembership(req.params.reference, req.auth!.sub);
    const [current, history] = await Promise.all([
      getCurrentMembership(req.auth!.sub),
      listPaymentHistory(req.auth!.sub),
    ]);
    res.json({ success: true, data: { current, history } });
  } catch (error) {
    next(error);
  }
});

router.post('/cancel', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await cancelMembership(req.auth!.sub);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;