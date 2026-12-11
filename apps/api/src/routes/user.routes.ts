import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  updateProfileSchema,
  changePasswordSchema,
} from '@syncexc/shared';
import {
  getUserById,
  updateUserProfile,
  changeUserPassword,
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../services/user.service';
import { getWalletSummary } from '../services/wallet.service';
import { listUserTaskAttempts } from '../services/task.service';
import { getCurrentMembership } from '../services/membership.service';

const router = Router();

router.use(requireAuth);

router.get('/profile', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getUserById(req.auth!.sub);
    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/profile',
  validate(updateProfileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await updateUserProfile(req.auth!.sub, req.body);
      const user = await getUserById(req.auth!.sub);
      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/change-password',
  validate(changePasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await changeUserPassword(
        req.auth!.sub,
        req.body.currentPassword,
        req.body.newPassword
      );
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const prefs = await getNotificationPreferences(req.auth!.sub);
    res.json({ success: true, data: prefs });
  } catch (error) {
    next(error);
  }
});

router.patch('/settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await updateNotificationPreferences(req.auth!.sub, req.body ?? {});
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.get('/dashboard', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.auth!.sub;
    const [wallet, attempts, membership] = await Promise.all([
      getWalletSummary(userId),
      listUserTaskAttempts(userId, 1, 5),
      getCurrentMembership(userId),
    ]);
    res.json({
      success: true,
      data: {
        wallet,
        membership,
        recentAttempts: attempts.items,
        totalAttempts: attempts.total,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;