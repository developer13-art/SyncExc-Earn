import { Router, Request, Response, NextFunction } from 'express';
import { validate } from '../middleware/validate';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
} from '@syncexc/shared';
import {
  registerUser,
  loginUser,
  refreshSession,
  logoutSession,
  logoutAllSessions,
} from '../services/auth.service';
import { requireAuth } from '../middleware/auth';
import { UnauthorizedError } from '../middleware/errorHandler';

const router = Router();

router.post(
  '/register',
  validate(registerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await registerUser(req.body);
      res.status(201).json({ success: true, data: session });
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
      const session = await loginUser(req.body);
      res.json({ success: true, data: session });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/refresh',
  validate(refreshTokenSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await refreshSession(req.body.refreshToken);
      res.json({ success: true, data: session });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/logout',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.body?.refreshToken;
      if (typeof token !== 'string') throw new UnauthorizedError('Missing refresh token');
      await logoutSession(req.auth!.sub, token);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/logout-all',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await logoutAllSessions(req.auth!.sub);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;