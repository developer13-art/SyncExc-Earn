import { prisma } from '../db/prisma';
import { NotFoundError } from '../middleware/errorHandler';
import { hashPassword, verifyPassword } from '../lib/password';
import type { AdminRole, AuthUser } from '@syncexc/shared';
import { BadRequestError } from '../middleware/errorHandler';

export async function getUserById(userId: string): Promise<AuthUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        where: { status: 'active' },
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: { membershipPlan: true },
      },
    },
  });

  if (!user) throw new NotFoundError('User not found');

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    country: user.country,
    accountStatus: user.accountStatus as AuthUser['accountStatus'],
    emailVerified: user.emailVerifiedAt !== null,
    phoneVerified: user.phoneVerifiedAt !== null,
    membershipTier: (user.memberships[0]?.membershipPlan.name ?? 'free') as AuthUser['membershipTier'],
    role: user.role === 'admin' ? 'admin' : user.role === 'advertiser' ? 'advertiser' : 'user',
    adminRole: (user.adminRole as AdminRole | null) ?? undefined,
  };
}

export async function updateUserProfile(
  userId: string,
  input: { fullName?: string; phone?: string }
): Promise<void> {
  if (input.phone) {
    const existing = await prisma.user.findFirst({
      where: { phone: input.phone, NOT: { id: userId } },
      select: { id: true },
    });
    if (existing) throw new BadRequestError('Phone number already in use');
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.fullName ? { fullName: input.fullName } : {}),
      ...(input.phone ? { phone: input.phone, phoneVerifiedAt: null } : {}),
    },
  });
}

export async function updateNotificationPreferences(
  userId: string,
  prefs: Record<string, boolean>
): Promise<void> {
  const profile = await prisma.userProfile.findUnique({ where: { userId } });
  if (!profile) {
    await prisma.userProfile.create({
      data: { userId, notificationPreferences: prefs },
    });
    return;
  }
  await prisma.userProfile.update({
    where: { userId },
    data: { notificationPreferences: prefs },
  });
}

export async function getNotificationPreferences(
  userId: string
): Promise<Record<string, boolean>> {
  const profile = await prisma.userProfile.findUnique({ where: { userId } });
  return (profile?.notificationPreferences as Record<string, boolean>) ?? {
    email: true,
    inApp: true,
    taskUpdates: true,
  };
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user) throw new NotFoundError('User not found');

  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw new BadRequestError('Current password is incorrect');

  const hash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: hash } });
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}