import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string, fallback = ''): string {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value : fallback;
}

function int(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be a number`);
  }
  return parsed;
}

export const config = {
  env: optional('NODE_ENV', 'development'),
  isProduction: optional('NODE_ENV', 'development') === 'production',
  port: int('PORT', 4000),
  apiBaseUrl: optional('API_BASE_URL', 'http://localhost:4000'),
  webOrigin: optional('WEB_ORIGIN', 'http://localhost:5173'),
  logLevel: optional('LOG_LEVEL', 'info'),

  databaseUrl: required('DATABASE_URL'),

  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET'),
    refreshSecret: required('JWT_REFRESH_SECRET'),
    accessTtl: int('JWT_ACCESS_TTL', 900),
    refreshTtl: int('JWT_REFRESH_TTL', 2592000),
  },

  paystack: {
    secretKey: optional('PAYSTACK_SECRET_KEY'),
    publicKey: optional('PAYSTACK_PUBLIC_KEY'),
    webhookSecret: optional('PAYSTACK_WEBHOOK_SECRET'),
  },

  providers: {
    cpx: {
      appId: optional('CPX_APP_ID'),
      secureHash: optional('CPX_SECURE_HASH'),
    },
    bitlabs: {
      appId: optional('BITLABS_APP_ID'),
      secret: optional('BITLABS_SECRET'),
    },
    lootably: {
      appId: optional('LOOTABLY_APP_ID'),
      secret: optional('LOOTABLY_SECRET'),
    },
    offerwall: {
      appId: optional('OFFERWALL_APP_ID'),
      secret: optional('OFFERWALL_SECRET'),
    },
  },
} as const;

export type AppConfig = typeof config;