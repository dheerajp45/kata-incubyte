import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { RateLimitOptions } from './common/middleware/rate-limit';
import { errorHandler } from './common/middleware/error-handler';
import { notFoundHandler } from './common/middleware/not-found';
import { corsOrigins, isProduction } from './config/env';
import { adminService } from './modules/admin/admin.container';
import { createAdminRouter } from './modules/admin/admin.router';
import { authenticate, authService, authTokens } from './modules/auth/auth.container';
import { createAuthLimiters } from './modules/auth/auth.rate-limit';
import { createAuthRouter } from './modules/auth/auth.router';
import { bookingsService } from './modules/bookings/bookings.container';
import { createBookingsRouter } from './modules/bookings/bookings.router';
import { eventsService } from './modules/events/events.container';
import { createEventsRouter } from './modules/events/events.router';
import { healthRouter } from './modules/health/health.router';

export interface AppOptions {
  /**
   * Replaces the default auth budgets. The integration suite injects a tiny
   * window instead of sleeping for fifteen minutes or disabling the guard.
   */
  authRateLimit?: { login?: RateLimitOptions; register?: RateLimitOptions };
}

/**
 * Builds the Express application without opening a port.
 *
 * Separating construction from `listen()` is what lets integration tests drive
 * the real middleware stack through Supertest.
 */
export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  if (isProduction) {
    // Render, Fly and Vercel terminate TLS in front of the app. Without this,
    // `req.ip` is the proxy's address and one caller could exhaust the auth
    // budget for everybody.
    app.set('trust proxy', 1);
  }
  app.use(helmet());
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  // Feature routers are mounted here, one per module.
  app.use('/api/health', healthRouter);
  app.use(
    '/api/auth',
    createAuthRouter(authService, authTokens, createAuthLimiters(options.authRateLimit)),
  );
  app.use('/api/events', createEventsRouter(eventsService, bookingsService, authenticate));
  app.use('/api/bookings', createBookingsRouter(bookingsService, authenticate));
  app.use('/api/admin', createAdminRouter(adminService, authenticate));

  // Order matters: unmatched routes become 404s, then every error is formatted.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
