import request from 'supertest';
import { createApp } from '../../src/app';

const app = createApp();

describe('unknown routes', () => {
  it('returns a 404 with the shared error envelope', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: expect.stringContaining('/api/does-not-exist'),
    });
  });
});
