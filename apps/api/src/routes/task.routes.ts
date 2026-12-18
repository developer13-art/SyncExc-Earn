import { Router, Request, Response, NextFunction } from 'express';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { paginationSchema, startTaskSchema } from '@syncexc/shared';
import {
  listTasks,
  getTaskDetail,
  startTask,
  listUserTaskAttempts,
  getTaskAttemptStatus,
} from '../services/task.service';
import { getUserById } from '../services/user.service';

const router = Router();

router.get('/', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const result = await listTasks({
      userId: req.auth?.sub,
      page: parsed.page,
      pageSize: parsed.pageSize,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      providerId: typeof req.query.providerId === 'string' ? req.query.providerId : undefined,
    });
    res.json({
      success: true,
      data: {
        items: result.items,
        page: parsed.page,
        pageSize: parsed.pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / parsed.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.use(requireAuth);

router.get('/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = paginationSchema.parse(req.query);
    const result = await listUserTaskAttempts(
      req.auth!.sub,
      parsed.page,
      parsed.pageSize
    );
    res.json({
      success: true,
      data: {
        items: result.items,
        page: parsed.page,
        pageSize: parsed.pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / parsed.pageSize),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const task = await getTaskDetail(req.params.id, req.auth!.sub);
    res.json({ success: true, data: task });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/:id/start',
  validate(startTaskSchema.pick({}).passthrough().optional()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await getUserById(req.auth!.sub);
      const result = await startTask({
        userId: req.auth!.sub,
        userCountry: user.country,
        taskId: req.params.id,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/attempt/:attemptId/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await getTaskAttemptStatus(req.auth!.sub, req.params.attemptId);
    res.json({ success: true, data: status });
  } catch (error) {
    next(error);
  }
});

export default router;