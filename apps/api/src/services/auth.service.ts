import crypto from 'crypto';
import { prisma } from '../db/prisma';
import { hashPassword, verifyPassword } from '../lib/password';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  generateSessionReference,
  hashToken,
} from '../lib/jwt';
import { config } from '../config';
import {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../middleware/errorHandler';
import type { RegisterInput, LoginInput } from '@syncexc/shared';
import { recordAudit } from './audit.service';
import { notifyUser } from './notification.service';

function generateReferralCode(): string {
  return `SE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    country: string;
    accountStatus: string;
    emailVerified: boolean;
    phoneVerified: boolean;
    membershipTier: string;
    role: 'user' | 'advertiser' | 'admin';
    adminRole?: string;
    referralCode: string;
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthSession> {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: input.email }, { phone: input.phone }] },
    select: { id: true, email: true, phone: true },
  });
  if (existing) {
    throw new ConflictError('An account with these details already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const referralCode = generateReferralCode();

  const freePlan = await prisma.membershipPlan.findUnique({ where: { name: 'free' } });
  if (!freePlan) {
    throw new BadRequestError('Free membership plan is not configured');
  }

  let referrerId: string | null = null;
  if (input.referralCode) {
    const referrer = await prisma.user.findUnique({
      where: { referralCode: input.referralCode },
      select: { id: true },
    });
    referrerId = referrer?.id ?? null;
  }

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash,
        country: input.country,
        referralCode,
        profile: {
          create: {
            notificationPreferences: {
              email: true,
              inApp: true,
              taskUpdates: true,
            },
          },
        },
        wallet: {
          create: {},
        },
        memberships: {
          create: {
            membershipPlanId: freePlan.id,
            status: 'active',
          },
        },
      },
    });

    if (referrerId) {
      await tx.referral.create({
        data: {
          referrerUserId: referrerId,
          referredUserId: created.id,
          referralCode: input.referralCode as string,
          status: 'pending',
        },
      });
    }

    return created;
  });

  await recordAudit({
    actorUserId: user.id,
    action: 'user.registered',
    affectedRecord: user.id,
    metadata: { email: user.email, referral: referrerId !== null },
  });

  await notifyUser({
    userId: user.id,
    type: 'account',
    title: 'Welcome to SyncExc Earn',
    body: 'Your account has been created. Verify your email to start accessing tasks.',
  });

  return createSession(user.id, user.email);
}

export async function loginUser(input: LoginInput): Promise<AuthSession> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, passwordHash: true, accountStatus: true, role: true, adminRole: true },
  });

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const passwordOk = await verifyPassword(input.password, user.passwordHash);
  if (!passwordOk) {
    await recordAudit({
      actorUserId: user.id,
      action: 'auth.login_failed',
      affectedRecord: user.id,
      metadata: { email: input.email },
    });
    throw new UnauthorizedError('Invalid email or password');
  }

  if (user.accountStatus !== 'active') {
    throw new UnauthorizedError('This account is not active');
  }

  await recordAudit({
    actorUserId: user.id,
    action: 'auth.login',
    affectedRecord: user.id,
  });

  return createSession(user.id, user.email);
}

export async function createSession(userId: string, email: string): Promise<AuthSession> {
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

  if (!user) {
    throw new UnauthorizedError('User account not found');
  }

  const sessionReference = generateSessionReference();
  const refreshToken = signRefreshToken({ sub: user.id, sessionReference });
  const refreshTokenHash = hashToken(refreshToken);

  await prisma.session.create({
    data: {
      userId: user.id,
      sessionReference,
      refreshTokenHash,
      expiresAt: new Date(Date.now() + config.jwt.refreshTtl * 1000),
    },
  });

  const access = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role === 'admin' ? 'admin' : user.role === 'advertiser' ? 'advertiser' : 'user',
    ...(user.adminRole ? { adminRole: user.adminRole } : {}),
  });

  const tier = user.memberships[0]?.membershipPlan.name ?? 'free';

  return {
    accessToken: access.token,
    refreshToken,
    expiresIn: access.expiresIn,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      country: user.country,
      accountStatus: user.accountStatus,
      emailVerified: user.emailVerifiedAt !== null,
      phoneVerified: user.phoneVerifiedAt !== null,
      membershipTier: tier,
      role: user.role === 'admin' ? 'admin' : user.role === 'advertiser' ? 'advertiser' : 'user',
      adminRole: user.adminRole ?? undefined,
      referralCode: user.referralCode,
    },
  };
}

export async function refreshSession(refreshToken: string): Promise<AuthSession> {
  let payload: { sub: string; sessionReference: string };
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new UnauthorizedError('Invalid refresh token');
  }

  const session = await prisma.session.findUnique({
    where: { sessionReference: payload.sessionReference },
  });

  if (!session || session.revokedAt !== null || session.expiresAt < new Date()) {
    throw new UnauthorizedError('Session expired or revoked');
  }

  if (session.refreshTokenHash !== hashToken(refreshToken)) {
    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError('Refresh token mismatch');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, accountStatus: true },
  });

  if (!user || user.accountStatus !== 'active') {
    throw new UnauthorizedError('User account is not active');
  }

  return createSession(user.id, user.email);
}

export async function logoutSession(
  userId: string,
  refreshToken: string
): Promise<void> {
  const hash = hashToken(refreshToken);
  await prisma.session.updateMany({
    where: { userId, refreshTokenHash: hash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await recordAudit({
    actorUserId: userId,
    action: 'auth.logout',
    affectedRecord: userId,
  });
}

export async function logoutAllSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await recordAudit({
    actorUserId: userId,
    action: 'auth.logout_all',
    affectedRecord: userId,
  });
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user) throw new UnauthorizedError('User not found');

  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw new BadRequestError('Current password is incorrect');

  const newHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });

  await logoutAllSessions(userId);

  await recordAudit({
    actorUserId: userId,
    action: 'auth.password_changed',
    affectedRecord: userId,
  });
}

export async function markEmailVerified(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { emailVerifiedAt: new Date() },
  });
}

export async function markPhoneVerified(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { phoneVerifiedAt: new Date() },
  });
}