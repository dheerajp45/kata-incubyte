import request from 'supertest';
import { createApp } from '../../src/app';
import { disconnectDatabase } from '../helpers/db';

const app = createApp();

describe('GET /api/health', () => {
  afterAll(async () => {
    await disconnectDatabase();
  });

  it('reports the API and the database as healthy', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', database: 'up' });
    expect(typeof response.body.uptime).toBe('number');
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
  });
});
