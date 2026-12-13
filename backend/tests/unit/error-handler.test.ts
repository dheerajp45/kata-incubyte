import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { errorHandler } from '../../src/common/middleware/error-handler';
import { ConflictError } from '../../src/common/errors/app-error';

/** Builds a throwaway app whose only route throws the given error. */
function appThrowing(error: unknown) {
  const app = express();
  app.get('/boom', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  it('maps a domain error to its status code and envelope', async () => {
    const response = await request(appThrowing(new ConflictError('Event code is already in use'))).get(
      '/boom',
    );

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: { code: 'CONFLICT', message: 'Event code is already in use' },
    });
  });

  it('maps a ZodError to 400 with field-level details', async () => {
    const schema = z.object({ email: z.string() });
    const result = schema.safeParse({ email: 42 });
    expect(result.success).toBe(false);

    const response = await request(appThrowing(result.error)).get('/boom');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { field: 'email', message: expect.any(String) },
    ]);
  });

  it('hides unexpected errors behind a generic 500 response', async () => {
    const response = await request(appThrowing(new Error('connection string leaked here'))).get(
      '/boom',
    );

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
    expect(JSON.stringify(response.body)).not.toContain('connection string leaked here');
  });
});
