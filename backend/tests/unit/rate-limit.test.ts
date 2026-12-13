import express from 'express';
import request from 'supertest';
import { rateLimit } from '../../src/common/middleware/rate-limit';

/**
 * Minimal app around the limiter. `X-Client` stands in for a caller identity
 * so keying can be exercised without depending on a proxy configuration.
 */
function appWithLimiter(options: Parameters<typeof rateLimit>[0]) {
  const app = express();

  app.use(rateLimit({ key: (req) => req.header('x-client') ?? 'anonymous', ...options }));
  app.get('/ping', (_req, res) => {
    res.json({ ok: true });
  });

  return app;
}

describe('rateLimit', () => {
  it('lets the budget through and rejects the request after it', async () => {
    const app = appWithLimiter({ windowMs: 60_000, max: 3 });

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await request(app).get('/ping').expect(200);
    }

    const blocked = await request(app).get('/ping').expect(429);

    expect(blocked.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
      },
    });
  });

  it('advertises the remaining budget and when it resets', async () => {
    const now = () => new Date('2026-12-13T10:00:00.000Z').getTime();
    const app = appWithLimiter({ windowMs: 60_000, max: 2, now });

    const first = await request(app).get('/ping').expect(200);

    expect(first.headers['ratelimit-limit']).toBe('2');
    expect(first.headers['ratelimit-remaining']).toBe('1');
    expect(first.headers['ratelimit-reset']).toBe('60');

    const second = await request(app).get('/ping').expect(200);
    expect(second.headers['ratelimit-remaining']).toBe('0');

    const blocked = await request(app).get('/ping').expect(429);
    expect(blocked.headers['retry-after']).toBe('60');
  });

  it('starts a fresh budget once the window has passed', async () => {
    let clock = 0;
    const app = appWithLimiter({ windowMs: 60_000, max: 1, now: () => clock });

    await request(app).get('/ping').expect(200);
    await request(app).get('/ping').expect(429);

    clock = 60_001;

    await request(app).get('/ping').expect(200);
  });

  it('keeps one caller from exhausting another caller budget', async () => {
    const app = appWithLimiter({ windowMs: 60_000, max: 1 });

    await request(app).get('/ping').set('x-client', 'ada').expect(200);
    await request(app).get('/ping').set('x-client', 'ada').expect(429);

    await request(app).get('/ping').set('x-client', 'grace').expect(200);
  });

  it('uses the configured message when one is given', async () => {
    const app = appWithLimiter({
      windowMs: 60_000,
      max: 1,
      message: 'Too many sign-in attempts. Try again in a few minutes.',
    });

    await request(app).get('/ping').expect(200);
    const blocked = await request(app).get('/ping').expect(429);

    expect(blocked.body.error.message).toBe(
      'Too many sign-in attempts. Try again in a few minutes.',
    );
  });
});
