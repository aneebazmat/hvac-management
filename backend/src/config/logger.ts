import pino from 'pino';
import { env } from './env';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.PasswordHash',
      '*.token',
      '*.secret',
      '*.JWT_SECRET',
      '*.DB_PASSWORD',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'hvac-management-api',
    env: env.NODE_ENV,
  },
});
