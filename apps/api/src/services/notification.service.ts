import { prisma } from '../db/prisma';
import { logger } from '../lib/logger';

export interface NotifyInput {
  userId: string;
  type: string;
  title: string;
  body: string;
}

export async function notifyUser(input: NotifyInput): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
      },
    });
  } catch (error) {
    logger.error({ err: error, userId: input.userId }, 'Failed to create notification');
  }
}

export async function markNotificationRead(
  userId: string,
  notificationId: string
): Promise<void> {
  await prisma.notification.updateMany({
    where: { id: notificationId, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}