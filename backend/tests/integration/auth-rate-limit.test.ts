import request from 'supertest';
import { createApp } from '../../src/app';
import { resetDatabase, disconnectDatabase } from '../helpers/db';

/**
 * A deliberately tiny budget, injected through the app factory, so the test
 * proves the wiring without waiting fifteen minutes. Production defaults are
 * deliberately loose (see `modules/auth/auth.rate-limit.ts`).
 */
function appWithTightLoginLimit() {
  return createApp({
    authRateLimit: {
      login: { windowMs: 60_000, max: 3 },
      register: { windowMs: 60_000, max: 2 },
    },
  });
}

const wrongCredentials = {
  email: 'nobody@example.com',
  password: 'not-the-password',
};

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('auth rate limiting', () => {
  it('throttles repeated login attempts, whatever the outcome', async () => {
    const app = appWithTightLoginLimit();

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await request(app).post('/api/auth/login').send(wrongCredentials).expect(401);
    }

    const blocked = await request(app).post('/api/auth/login').send(wrongCredentials).expect(429);

    expect(blocked.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many sign-in attempts. Try again in a few minutes.',
      },
    });
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('keeps the login and register budgets independent', async () => {
    const app = appWithTightLoginLimit();

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await request(app).post('/api/auth/login').send(wrongCredentials).expect(401);
    }
    await request(app).post('/api/auth/login').send(wrongCredentials).expect(429);

    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' })
      .expect(201);
  });

  it('throttles sign-up flooding separately', async () => {
    const app = appWithTightLoginLimit();
    const person = { name: 'Ada Lovelace', password: 'correct-horse' };

    await request(app)
      .post('/api/auth/register')
      .send({ ...person, email: 'first@example.com' })
      .expect(201);
    await request(app)
      .post('/api/auth/register')
      .send({ ...person, email: 'second@example.com' })
      .expect(201);

    const blocked = await request(app)
      .post('/api/auth/register')
      .send({ ...person, email: 'third@example.com' })
      .expect(429);

    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});
