import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { requestWithdrawalSchema } from '@syncexc/shared';
import {
  requestWithdrawal,
  listUserWithdrawals,
} from '../services/withdrawal.service';

const router = Router();

router.use(requireAuth);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await listUserWithdrawals(req.auth!.sub);
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  validate(requestWithdrawalSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const withdrawal = await requestWithdrawal({
        userId: req.auth!.sub,
        bankAccountId: req.body.bankAccountId,
        amountKobo: req.body.amountKobo,
      });
      res.status(201).json({ success: true, data: withdrawal });
    } catch (error) {
      next(error);
    }
  }
);

export default router;