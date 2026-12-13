import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/middleware/async-handler';
import { requireRole } from '../auth/require-role';
import { AdminController } from './admin.controller';
import type { AdminService } from './admin.service';

/**
 * Admin-only reporting.
 *
 * Authentication and the ADMIN role are applied once for the whole router so a
 * new admin route cannot accidentally ship unauthorised.
 */
export function createAdminRouter(service: AdminService, authenticate: RequestHandler): Router {
  const router = Router();
  const controller = new AdminController(service);

  router.use(authenticate, requireRole('ADMIN'));

  router.get('/summary', asyncHandler(controller.summary));

  return router;
}
