import { Router } from 'express';
import { asyncHandler } from '../../common/middleware/async-handler';
import { checkDatabase } from './health.service';

export const healthRouter = Router();

/**
 * GET /api/health
 * 200 when the API and database are reachable, 503 when the database is not.
 * The uptime and timestamp fields make the response useful in logs and probes.
 */
healthRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const database = await checkDatabase();
    const healthy = database === 'up';

    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      database,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  }),
);
