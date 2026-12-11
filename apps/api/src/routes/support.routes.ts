import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createSupportTicketSchema,
  replySupportTicketSchema,
} from '@syncexc/shared';
import {
  createTicket,
  listUserTickets,
  getTicketWithMessages,
  replyToTicket,
} from '../services/support.service';

const router = Router();

router.use(requireAuth);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tickets = await listUserTickets(req.auth!.sub);
    res.json({ success: true, data: tickets });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  validate(createSupportTicketSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ticket = await createTicket({
        userId: req.auth!.sub,
        category: req.body.category,
        subject: req.body.subject,
        message: req.body.message,
      });
      res.status(201).json({ success: true, data: ticket });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await getTicketWithMessages(req.params.id, req.auth!.sub);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/:id/reply',
  validate(replySupportTicketSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await replyToTicket({
        ticketId: req.params.id,
        senderId: req.auth!.sub,
        senderRole: 'user',
        body: req.body.message,
      });
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;