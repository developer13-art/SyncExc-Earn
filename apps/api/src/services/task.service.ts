import { prisma } from '../db/prisma';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../middleware/errorHandler';
import type {
  TaskSummary,
  TaskDetail,
  TaskCategory,
  MembershipTier,
} from '@syncexc/shared';
import { taskAttemptReference } from '../lib/helpers';
import { getCurrentMembership, taskRewardLimitKobo } from './membership.service';

export interface ListTasksInput {
  userId?: string;
  page: number;
  pageSize: number;
  category?: string;
  providerId?: string;
  minRewardKobo?: number;
  maxRewardKobo?: number;
}

export async function listTasks(input: ListTasksInput): Promise<{
  items: TaskSummary[];
  total: number;
}> {
  const membership = input.userId
    ? await getCurrentMembership(input.userId)
    : { id: null, tier: 'free' as MembershipTier, status: 'active', startsAt: null, expiresAt: null };
  const rewardLimit = taskRewardLimitKobo(membership.tier);
  const where: Record<string, unknown> = { status: 'active' };

  if (input.category) where.category = input.category;
  if (input.providerId) where.providerId = input.providerId;

  const tasks = await prisma.task.findMany({
    where,
    include: { provider: true },
    orderBy: { createdAt: 'desc' },
  });

  const items = tasks
    .map((t) => {
      const reward = (t.rewardConfiguration as { userRewardKobo?: number } | null)?.userRewardKobo ?? 0;
      return {
        id: t.id,
        title: t.title,
        category: t.category as TaskCategory,
        providerName: t.provider?.name ?? null,
        rewardKobo: reward,
        membershipEligibility: t.membershipEligibility as MembershipTier[],
        countryEligibility: t.countryEligibility,
        deviceEligibility: t.deviceEligibility,
        estimatedMinutes:
          ((t.requirements as { estimatedMinutes?: number } | null)?.estimatedMinutes) ?? null,
        status: t.status,
      };
    })
    .filter((t) => {
      if (t.rewardKobo < 5000) return false;
      if (rewardLimit !== null && t.rewardKobo > rewardLimit) return false;
      if (!t.membershipEligibility.includes(membership.tier)) return false;
      const countries = t.countryEligibility.map((country) => String(country).toUpperCase());
      if (!countries.includes('ALL') && !countries.includes('NG')) return false;
      if (input.minRewardKobo !== undefined && t.rewardKobo < input.minRewardKobo) return false;
      if (input.maxRewardKobo !== undefined && t.rewardKobo > input.maxRewardKobo) return false;
      return true;
    });

  const total = items.length;
  const start = (input.page - 1) * input.pageSize;
  return { items: items.slice(start, start + input.pageSize), total };
}

export async function getTaskDetail(taskId: string, userId: string): Promise<TaskDetail> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { provider: true },
  });
  if (!task) throw new NotFoundError('Task not found');

  const membership = await getCurrentMembership(userId);
  const reward = (task.rewardConfiguration as { userRewardKobo?: number } | null)?.userRewardKobo ?? 0;
  const rewardLimit = taskRewardLimitKobo(membership.tier);
  if (!task.membershipEligibility.includes(membership.tier) || (rewardLimit !== null && reward > rewardLimit)) {
    throw new ForbiddenError('Your membership tier cannot access this task');
  }

  return {
    id: task.id,
    title: task.title,
    category: task.category as TaskCategory,
    providerName: task.provider?.name ?? null,
    rewardKobo: reward,
    membershipEligibility: task.membershipEligibility as MembershipTier[],
    countryEligibility: task.countryEligibility,
    deviceEligibility: task.deviceEligibility,
    estimatedMinutes:
      ((task.requirements as { estimatedMinutes?: number } | null)?.estimatedMinutes) ?? null,
    status: task.status,
    description: task.description,
    requirements: (task.requirements as Record<string, unknown>) ?? null,
    startsAt: task.startsAt ? task.startsAt.toISOString() : null,
    expiresAt: task.expiresAt ? task.expiresAt.toISOString() : null,
  };
}

export async function startTask(input: {
  userId: string;
  userCountry: string;
  taskId: string;
}): Promise<{ trackingReference: string; taskAttemptId: string }> {
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    include: { provider: true },
  });
  if (!task) throw new NotFoundError('Task not found');
  if (task.status !== 'active') throw new BadRequestError('Task is not active');

  if (!task.countryEligibility.includes(input.userCountry)) {
    throw new ForbiddenError('Task is not available in your country');
  }

  const membership = await getCurrentMembership(input.userId);
  if (!task.membershipEligibility.includes(membership.tier)) {
    throw new ForbiddenError('Your membership tier cannot access this task');
  }
  const reward = (task.rewardConfiguration as { userRewardKobo?: number } | null)?.userRewardKobo ?? 0;
  const rewardLimit = taskRewardLimitKobo(membership.tier);
  if (rewardLimit !== null && reward > rewardLimit) {
    throw new ForbiddenError(`Your membership tier can only access tasks paying up to ₦${rewardLimit / 100}`);
  }

  if (task.provider && task.provider.status !== 'active') {
    throw new BadRequestError('Task provider is not available');
  }

  const trackingReference = taskAttemptReference();

  const attempt = await prisma.taskAttempt.create({
    data: {
      userId: input.userId,
      taskId: task.id,
      trackingReference,
      status: 'started',
    },
  });

  return { trackingReference, taskAttemptId: attempt.id };
}

export async function listUserTaskAttempts(
  userId: string,
  page: number,
  pageSize: number
): Promise<{ items: any[]; total: number }> {
  const [attempts, total] = await Promise.all([
    prisma.taskAttempt.findMany({
      where: { userId },
      include: {
        task: { include: { provider: true } },
        conversion: true,
      },
      orderBy: { startedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.taskAttempt.count({ where: { userId } }),
  ]);

  const items = attempts.map((a) => ({
    id: a.id,
    taskId: a.taskId,
    taskTitle: a.task.title,
    providerName: a.task.provider?.name ?? null,
    trackingReference: a.trackingReference,
    status: a.status,
    rewardKobo: a.conversion?.userReward ?? null,
    startedAt: a.startedAt.toISOString(),
    completedAt: a.completedAt ? a.completedAt.toISOString() : null,
  }));

  return { items, total };
}

export async function getTaskAttemptStatus(
  userId: string,
  taskAttemptId: string
): Promise<any> {
  const attempt = await prisma.taskAttempt.findUnique({
    where: { id: taskAttemptId },
    include: {
      task: { include: { provider: true } },
      conversion: true,
    },
  });
  if (!attempt || attempt.userId !== userId) throw new NotFoundError('Task attempt not found');

  return {
    id: attempt.id,
    taskTitle: attempt.task.title,
    providerName: attempt.task.provider?.name ?? null,
    status: attempt.status,
    trackingReference: attempt.trackingReference,
    rewardKobo: attempt.conversion?.userReward ?? null,
    conversionStatus: attempt.conversion?.status ?? null,
    startedAt: attempt.startedAt.toISOString(),
    completedAt: attempt.completedAt ? attempt.completedAt.toISOString() : null,
  };
}