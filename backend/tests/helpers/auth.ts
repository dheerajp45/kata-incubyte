import request from 'supertest';
import type { Express } from 'express';
import { prisma } from '../../src/lib/prisma';

export const ADMIN = {
  name: 'Admin User',
  email: 'admin@test.dev',
  password: 'admin-password',
};

export const USER = {
  name: 'Normal User',
  email: 'user@test.dev',
  password: 'user-password',
};

interface Session {
  token: string;
  user: { id: string; email: string; role: string };
}

/** Registers an arbitrary person and returns their session. */
export async function registerUser(
  app: Express,
  person: { name: string; email: string; password: string },
): Promise<Session> {
  const response = await request(app).post('/api/auth/register').send(person).expect(201);
  return response.body as Session;
}

/** Registers a plain user and returns their session. */
export async function loginAsUser(app: Express): Promise<Session> {
  return registerUser(app, USER);
}

/** Registers a user, promotes them in the database, and returns their session. */
export async function loginAsAdmin(app: Express): Promise<Session> {
  const session = await registerUser(app, ADMIN);
  await prisma.user.update({ where: { email: ADMIN.email }, data: { role: 'ADMIN' } });
  return session;
}

export function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}
