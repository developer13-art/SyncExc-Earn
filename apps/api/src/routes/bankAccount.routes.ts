import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createBankAccountSchema } from '@syncexc/shared';
import {
  listBankAccounts,
  listNigerianBanks,
  resolveBankAccount,
  addBankAccount,
  removeBankAccount,
} from '../services/withdrawal.service';

const router = Router();

router.use(requireAuth);

router.get('/banks', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const banks = await listNigerianBanks();
    res.json({ success: true, data: banks.map(({ code, name }) => ({ code, name })) });
  } catch (error) {
    next(error);
  }
});

router.get('/resolve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const account = await resolveBankAccount({
      bankCode: typeof req.query.bankCode === 'string' ? req.query.bankCode : '',
      accountNumber: typeof req.query.accountNumber === 'string' ? req.query.accountNumber : '',
    });
    res.json({ success: true, data: account });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const accounts = await listBankAccounts(req.auth!.sub);
    res.json({ success: true, data: accounts });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  validate(createBankAccountSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const account = await addBankAccount({
        userId: req.auth!.sub,
        bankCode: req.body.bankCode,
        accountNumber: req.body.accountNumber,
      });
      res.status(201).json({ success: true, data: account });
    } catch (error) {
      next(error);
    }
  }
);

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await removeBankAccount(req.auth!.sub, req.params.id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;