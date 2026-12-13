import express from 'express';
import request from 'supertest';
import type { Role } from '@prisma/client';
import { requireRole } from '../../src/modules/auth/require-role';
import { errorHandler } from '../../src/common/middleware/error-handler';

/**
 * Minimal app that injects a user (as `authenticate` would) and protects one
 * route, so the role guard is tested without a database.
 */
function appWithRole(role: Role | null) {
  const app = express();

  app.use((req, _res, next) => {
    if (role) {
      req.user = {
        id: 'user-1',
        name: 'Test User',
        email: 'user@example.com',
        role,
        createdAt: new Date(),
      };
    }
    next();
  });

  app.get('/admin', requireRole('ADMIN'), (_req, res) => {
    res.json({ ok: true });
  });
  app.use(errorHandler);

  return app;
}

describe('requireRole', () => {
  it('allows a user with the required role', async () => {
    const response = await request(appWithRole('ADMIN')).get('/admin');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  it('forbids an authenticated user without the role', async () => {
    const response = await request(appWithRole('USER')).get('/admin');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('treats a missing user as unauthenticated', async () => {
    const response = await request(appWithRole(null)).get('/admin');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
