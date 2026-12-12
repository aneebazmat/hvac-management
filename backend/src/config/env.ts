import 'dotenv/config';
import { z } from 'zod';

const booleanFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    return val.trim().toLowerCase() === 'true';
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  DB_SERVER: z.string().min(1, 'DB_SERVER is required'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(1433),
  DB_INSTANCE: z.string().optional().default(''),
  DB_NAME: z.string().min(1, 'DB_NAME is required'),
  DB_USER: z.string().min(1, 'DB_USER is required'),
  DB_PASSWORD: z.string().min(1, 'DB_PASSWORD is required'),
  DB_ENCRYPT: booleanFromEnv.default(false),
  DB_TRUST_SERVER_CERT: booleanFromEnv.default(true),
  DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  DB_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(30000),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('30m'),
  SESSION_IDLE_MINUTES: z.coerce.number().int().min(1).max(240).default(15),
  COOKIE_NAME: z.string().min(1).default('hvac_token'),
  DEFAULT_TAX_RATE: z.coerce.number().min(0).max(1).default(0),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

const isTest = process.env.NODE_ENV === 'test';

const testDefaults: Record<string, string> = isTest
  ? {
      DB_SERVER: process.env.DB_SERVER?.trim() || 'localhost',
      DB_NAME: process.env.DB_NAME?.trim() || 'HVAC_Management',
      DB_USER: process.env.DB_USER?.trim() || 'test_user',
      DB_PASSWORD: process.env.DB_PASSWORD?.trim() || 'test_password',
      JWT_SECRET: process.env.JWT_SECRET?.trim() || 'test_jwt_secret_at_least_32_characters_long',
      LOG_LEVEL: process.env.LOG_LEVEL?.trim() || 'silent',
    }
  : {};

const parsed = envSchema.safeParse({ ...process.env, ...testDefaults });

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${issues}`);
}

export const env = parsed.data;
export type Env = typeof env;
