import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../config';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: 'user' | 'advertiser' | 'admin';
  adminRole?: string;
}

export interface RefreshTokenPayload {
  sub: string;
  sessionReference: string;
}

export function signAccessToken(payload: AccessTokenPayload): {
  token: string;
  expiresIn: number;
} {
  const options: SignOptions = { expiresIn: config.jwt.accessTtl };
  const token = jwt.sign(payload, config.jwt.accessSecret, options);
  return { token, expiresIn: config.jwt.accessTtl };
}

export function signRefreshToken(payload: RefreshTokenPayload): string {
  const options: SignOptions = { expiresIn: config.jwt.refreshTtl };
  return jwt.sign(payload, config.jwt.refreshSecret, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, config.jwt.accessSecret) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, config.jwt.refreshSecret) as RefreshTokenPayload;
}

export function generateSessionReference(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}