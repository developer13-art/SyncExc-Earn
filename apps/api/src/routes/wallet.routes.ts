import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { getWalletSummary, getWalletTransactions } from '../services/wallet.service';

const router = Router();

router.use(requireAuth);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await getWalletSummary(req.auth!.sub);
    res.json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
});

router.get('/transactions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const transactions = await getWalletTransactions(req.auth!.sub);
    res.json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
});

export default router;