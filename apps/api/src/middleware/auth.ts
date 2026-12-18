import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../lib/jwt';
import { UnauthorizedError, ForbiddenError } from './errorHandler';
import type { AccessTokenPayload } from '../lib/jwt';

declare global {
  namespace Express {
    interface Request {
      auth?: AccessTokenPayload;
    }
  }
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7);
}

export function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  if (!token) return next();
  try {
    req.auth = verifyAccessToken(token);
  } catch {
    // Public inventory remains available even with an expired or invalid optional token.
  }
  next();
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  if (!token) return next(new UnauthorizedError('Missing access token'));
  try {
    req.auth = verifyAccessToken(token);
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export function requireRole(...roles: Array<'user' | 'advertiser' | 'admin'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) return next(new UnauthorizedError());
    if (!roles.includes(req.auth.role)) {
      return next(new ForbiddenError('Insufficient role'));
    }
    next();
  };
}

export function requireAdminRole(...adminRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) return next(new UnauthorizedError());
    if (req.auth.role !== 'admin') return next(new ForbiddenError('Admin access required'));
    if (adminRoles.length > 0 && !adminRoles.includes(req.auth.adminRole ?? '')) {
      return next(new ForbiddenError('Insufficient administrative permission'));
    }
    next();
  };
}