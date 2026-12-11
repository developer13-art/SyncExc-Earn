import { Router, Request, Response, NextFunction } from 'express';
import { validate } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import { registerAdvertiserSchema } from '@syncexc/shared';
import {
  registerAdvertiser,
  loginAdvertiser,
  getAdvertiserDashboard,
  getAdvertiserById,
} from '../services/advertiser.service';
import { z } from 'zod';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const registerCombined = registerAdvertiserSchema.extend({
  password: z.string().min(8).max(128),
});

router.post(
  '/register',
  validate(registerCombined),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await registerAdvertiser(req.body);
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/login',
  validate(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await loginAdvertiser(req.body);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

router.use(requireAuth, requireRole('advertiser'));

router.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const advertiser = await getAdvertiserById(req.auth!.sub);
    res.json({ success: true, data: advertiser });
  } catch (error) {
    next(error);
  }
});

router.get('/dashboard', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await getAdvertiserDashboard(req.auth!.sub);
    res.json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
});

export default router;