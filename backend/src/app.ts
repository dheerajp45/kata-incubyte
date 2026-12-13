import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { corsOrigins } from './config/env';
import { errorHandler } from './common/middleware/error-handler';
import { notFoundHandler } from './common/middleware/not-found';
import { adminService } from './modules/admin/admin.container';
import { createAdminRouter } from './modules/admin/admin.router';
import { authenticate, authService, authTokens } from './modules/auth/auth.container';
import { createAuthRouter } from './modules/auth/auth.router';
import { bookingsService } from './modules/bookings/bookings.container';
import { createBookingsRouter } from './modules/bookings/bookings.router';
import { eventsService } from './modules/events/events.container';
import { createEventsRouter } from './modules/events/events.router';
import { healthRouter } from './modules/health/health.router';

/**
 * Builds the Express application without opening a port.
 *
 * Separating construction from `listen()` is what lets integration tests drive
 * the real middleware stack through Supertest.
 */
export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  // Feature routers are mounted here, one per module.
  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter(authService, authTokens));
  app.use('/api/events', createEventsRouter(eventsService, bookingsService, authenticate));
  app.use('/api/bookings', createBookingsRouter(bookingsService, authenticate));
  app.use('/api/admin', createAdminRouter(adminService, authenticate));

  // Order matters: unmatched routes become 404s, then every error is formatted.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
