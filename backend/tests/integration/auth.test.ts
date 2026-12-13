import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { resetDatabase, disconnectDatabase } from '../helpers/db';

const app = createApp();

const credentials = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'correct-horse',
};

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('POST /api/auth/register', () => {
  it('creates the account, returns a token and never exposes the hash', async () => {
    const response = await request(app).post('/api/auth/register').send(credentials);

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER',
    });
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(response.body.user).not.toHaveProperty('password');

    const stored = await prisma.user.findUnique({ where: { email: 'ada@example.com' } });
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$\d{2}\$/);
  });

  it('rejects a duplicate email with a clear 409', async () => {
    await request(app).post('/api/auth/register').send(credentials).expect(201);

    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...credentials, email: 'ADA@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatchObject({
      code: 'CONFLICT',
      message: expect.stringMatching(/already/i),
    });
    await expect(prisma.user.count()).resolves.toBe(1);
  });

  it('returns field-level 400 details for invalid input', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const fields = response.body.error.details.map((detail: { field: string }) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(credentials).expect(201);
  });

  it('returns a usable token for valid credentials', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'correct-horse' });

    expect(response.status).toBe(200);
    expect(response.body.token).toEqual(expect.any(String));

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${response.body.token}`);

    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('ada@example.com');
  });

  it('accepts the email in any case', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ADA@EXAMPLE.COM', password: 'correct-horse' });

    expect(response.status).toBe(200);
  });

  it('rejects a wrong password with 401 and a non-revealing message', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'UNAUTHORIZED',
      message: 'Invalid email or password',
    });
  });

  it('rejects an unknown email with the same 401 shape', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'correct-horse' });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Invalid email or password');
  });
});

describe('GET /api/auth/me', () => {
  it('rejects a request without a token', async () => {
    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a malformed token', async () => {
    const response = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-jwt');

    expect(response.status).toBe(401);
  });

  it('returns the authenticated user', async () => {
    const register = await request(app).post('/api/auth/register').send(credentials);
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${register.body.token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ email: 'ada@example.com', role: 'USER' });
  });

  it('reflects a role change immediately instead of trusting stale token claims', async () => {
    const register = await request(app).post('/api/auth/register').send(credentials);
    await prisma.user.update({ where: { email: 'ada@example.com' }, data: { role: 'ADMIN' } });

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${register.body.token}`);

    expect(response.body.user.role).toBe('ADMIN');
  });
});
