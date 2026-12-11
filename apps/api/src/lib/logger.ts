import pino from 'pino';
import { config } from '../config';

export const logger = pino({
  level: config.logLevel,
  base: undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'password',
      'passwordHash',
      'secret',
      'secretKey',
      'accessToken',
      'refreshToken',
      'accountNumber',
      'accountNumberEncrypted',
    ],
    censor: '[REDACTED]',
  },
});