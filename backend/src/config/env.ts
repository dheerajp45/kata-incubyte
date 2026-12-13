import path from 'node:path';
import { config } from 'dotenv';
import { z } from 'zod';

// Load `.env` for local development. Values already present in the real
// environment (CI, hosting provider) always win.
config({ path: path.resolve(process.cwd(), '.env'), quiet: true });

/**
 * The single source of truth for configuration. Every value is validated at
 * boot time: a misconfigured deploy fails immediately with a readable message
 * instead of throwing a confusing error on the first request.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DIRECT_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('1h'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  // Optional overrides; when unset, `modules/auth/auth.rate-limit.ts` picks the
  // budget (strict in production, generous under test, where a suite performs
  // dozens of real logins from one address).
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).optional(),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1).optional(),
});

export type Environment = z.infer<typeof envSchema>;

/**
 * Pure parser, exported so tests can exercise validation without touching
 * `process.env` or the filesystem.
 */
export function parseEnv(source: Record<string, string | undefined> = process.env): Environment {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return result.data;
}

export const env = parseEnv();

/** Comma-separated origins become a trimmed list for the CORS middleware. */
export const corsOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
