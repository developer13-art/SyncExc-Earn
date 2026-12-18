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

function optionalInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) ? parsed : Number.NaN;
}

const offerwallHighRewardReviewThresholdKobo = optionalInt('OFFERWALL_ME_HIGH_REWARD_REVIEW_KOBO', 500000);
if (offerwallHighRewardReviewThresholdKobo <= 0) {
  throw new Error('OFFERWALL_ME_HIGH_REWARD_REVIEW_KOBO must be a positive integer');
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

  offerwallMe: {
    apiKey: optional('OFFERWALL_ME_API_KEY') || optional('OFFERWALL_APP_ID'),
    secretKey: optional('OFFERWALL_ME_SECRET_KEY') || optional('OFFERWALL_SECRET'),
    bearerToken: optional('OFFERWALL_ME_BEARER_TOKEN') || optional('OFFERWALL_BEARER_TOKEN'),
    postbackUrl: optional(
      'OFFERWALL_ME_POSTBACK_URL',
      'https://earn.syncexc.com/api/postback/offerwall-me'
    ),
    baseUrl: optional('OFFERWALL_ME_BASE_URL', 'https://offerwall.me'),
    enabled: (optional('OFFERWALL_ME_ENABLED') || optional('OFFERWALL_ENABLED', 'false')).toLowerCase() === 'true',
    identityTtlSeconds: optionalInt('OFFERWALL_ME_IDENTITY_TTL_SECONDS', 3600),
    defaultCurrency: optional('OFFERWALL_ME_DEFAULT_CURRENCY', 'NGN'),
    exchangeRate: optional('OFFERWALL_ME_EXCHANGE_RATE', '1300'),
    highRewardReviewThresholdKobo: offerwallHighRewardReviewThresholdKobo,
  },
} as const;

export type AppConfig = typeof config;