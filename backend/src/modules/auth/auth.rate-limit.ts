import type { RequestHandler } from 'express';
import { rateLimit, type RateLimitOptions } from '../../common/middleware/rate-limit';
import { env, isTest } from '../../config/env';

/**
 * Budgets for the two doors into the auth module.
 *
 * Production allows ten attempts per fifteen minutes per address — enough for a
 * person who mistypes a password, far too few for a script. Tests run dozens of
 * real logins from one address, so the default there is effectively unlimited;
 * the limiter itself is proven by injecting a tight budget through `createApp`.
 *
 * Both values can be overridden with AUTH_RATE_LIMIT_MAX and
 * AUTH_RATE_LIMIT_WINDOW_MS without a code change.
 */
export const AUTH_RATE_LIMIT_MAX = env.AUTH_RATE_LIMIT_MAX ?? (isTest ? 10_000 : 10);
export const AUTH_RATE_LIMIT_WINDOW_MS = env.AUTH_RATE_LIMIT_WINDOW_MS ?? 15 * 60_000;

export interface AuthLimiters {
  login: RequestHandler;
  register: RequestHandler;
}

export interface AuthLimiterOverrides {
  login?: RateLimitOptions;
  register?: RateLimitOptions;
}

/**
 * Each door gets its own store, so burning the sign-in budget still lets a new
 * visitor register (and vice versa).
 */
export function createAuthLimiters(overrides: AuthLimiterOverrides = {}): AuthLimiters {
  const base = { windowMs: AUTH_RATE_LIMIT_WINDOW_MS, max: AUTH_RATE_LIMIT_MAX };

  return {
    login: rateLimit({
      ...base,
      message: 'Too many sign-in attempts. Try again in a few minutes.',
      ...overrides.login,
    }),
    register: rateLimit({
      ...base,
      message: 'Too many sign-up attempts. Try again in a few minutes.',
      ...overrides.register,
    }),
  };
}
