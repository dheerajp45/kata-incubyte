import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { disconnectDatabase, resetDatabase } from '../helpers/db';
import { bearer, loginAsAdmin, loginAsUser } from '../helpers/auth';
import { createEvent, daysFromNow, eventPayload } from '../helpers/factories';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('POST /api/events', () => {
  it('creates an event as an admin and returns the stored values', async () => {
    const admin = await loginAsAdmin(app);

    const response = await request(app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(eventPayload());

    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject({
      eventCode: 'GALA-2026',
      name: 'Winter Gala',
      venue: 'Grand Hall',
      category: 'CONCERT',
      ticketPrice: 99.5,
      seatsAvailable: 100,
    });
    expect(typeof response.body.event.id).toBe('string');
    await expect(prisma.event.count()).resolves.toBe(1);
  });

  it('normalises the event code to upper case', async () => {
    const admin = await loginAsAdmin(app);

    const response = await request(app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(eventPayload({ eventCode: '  gala-2026 ' }));

    expect(response.status).toBe(201);
    expect(response.body.event.eventCode).toBe('GALA-2026');
  });

  it('rejects a duplicate event code with a clear message', async () => {
    const admin = await loginAsAdmin(app);
    await request(app).post('/api/events').set(bearer(admin.token)).send(eventPayload()).expect(201);

    const response = await request(app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(eventPayload({ name: 'Another gala' }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
    expect(response.body.error.message).toContain('GALA-2026');
    await expect(prisma.event.count()).resolves.toBe(1);
  });

  it('treats the code as case-insensitive for duplicates', async () => {
    const admin = await loginAsAdmin(app);
    await request(app).post('/api/events').set(bearer(admin.token)).send(eventPayload()).expect(201);

    const response = await request(app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(eventPayload({ eventCode: 'gala-2026' }));

    expect(response.status).toBe(409);
  });

  it('forbids a normal user', async () => {
    const user = await loginAsUser(app);

    const response = await request(app)
      .post('/api/events')
      .set(bearer(user.token))
      .send(eventPayload());

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    await expect(prisma.event.count()).resolves.toBe(0);
  });

  it('requires authentication', async () => {
    const response = await request(app).post('/api/events').send(eventPayload());

    expect(response.status).toBe(401);
    await expect(prisma.event.count()).resolves.toBe(0);
  });

  it('rejects an event date in the past', async () => {
    const admin = await loginAsAdmin(app);

    const response = await request(app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(eventPayload({ eventDate: daysFromNow(-1).toISOString() }));

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/future/i);
    await expect(prisma.event.count()).resolves.toBe(0);
  });

  it('returns field-level details for an unknown category', async () => {
    const admin = await loginAsAdmin(app);

    const response = await request(app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(eventPayload({ category: 'POTTERY' }));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const fields = response.body.error.details.map((detail: { field: string }) => detail.field);
    expect(fields).toContain('category');
  });

  it('rejects zero seats', async () => {
    const admin = await loginAsAdmin(app);

    const response = await request(app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(eventPayload({ seatsAvailable: 0 }));

    expect(response.status).toBe(400);
    const fields = response.body.error.details.map((detail: { field: string }) => detail.field);
    expect(fields).toContain('seatsAvailable');
  });
});

describe('GET /api/events', () => {
  it('returns only upcoming events, soonest first, with pagination metadata', async () => {
    const user = await loginAsUser(app);
    await createEvent({ eventCode: 'LATER', eventDate: daysFromNow(20) });
    await createEvent({ eventCode: 'SOON', eventDate: daysFromNow(5) });
    await createEvent({ eventCode: 'PAST', eventDate: daysFromNow(-5) });

    const response = await request(app).get('/api/events').set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      'SOON',
      'LATER',
    ]);
    expect(response.body.meta).toEqual({ page: 1, limit: 12, total: 2, totalPages: 1 });
  });

  it('paginates without duplicating events', async () => {
    const user = await loginAsUser(app);
    for (const [index, days] of [3, 6, 9].entries()) {
      await createEvent({ eventCode: `CODE-${index}`, eventDate: daysFromNow(days) });
    }

    const first = await request(app)
      .get('/api/events?page=1&limit=2')
      .set(bearer(user.token));
    const second = await request(app)
      .get('/api/events?page=2&limit=2')
      .set(bearer(user.token));

    expect(first.body.events).toHaveLength(2);
    expect(first.body.meta.totalPages).toBe(2);
    expect(second.body.events).toHaveLength(1);
    expect(second.body.events[0].eventCode).toBe('CODE-2');
  });

  it('requires authentication', async () => {
    await request(app).get('/api/events').expect(401);
  });
});

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await createEvent({
      eventCode: 'GALA-1',
      name: 'Winter Gala',
      venue: 'Grand Hall',
      category: 'CONCERT',
      eventDate: daysFromNow(10),
      ticketPrice: 100,
    });
    await createEvent({
      eventCode: 'SUMMIT-1',
      name: 'Tech Summit',
      venue: 'Convention Centre',
      category: 'CONFERENCE',
      eventDate: daysFromNow(40),
      ticketPrice: 250,
    });
  });

  it('matches the name, case-insensitively', async () => {
    const user = await loginAsUser(app);

    const response = await request(app)
      .get('/api/events/search?q=winter')
      .set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].eventCode).toBe('GALA-1');
  });

  it('matches the venue as well as the name', async () => {
    const user = await loginAsUser(app);

    const response = await request(app)
      .get('/api/events/search?q=convention')
      .set(bearer(user.token));

    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].eventCode).toBe('SUMMIT-1');
  });

  it('filters by category', async () => {
    const user = await loginAsUser(app);

    const response = await request(app)
      .get('/api/events/search?category=CONFERENCE')
      .set(bearer(user.token));

    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].eventCode).toBe('SUMMIT-1');
  });

  it('filters by price range', async () => {
    const user = await loginAsUser(app);

    const response = await request(app)
      .get('/api/events/search?minPrice=150&maxPrice=300')
      .set(bearer(user.token));

    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].eventCode).toBe('SUMMIT-1');
  });

  it('filters by date range', async () => {
    const user = await loginAsUser(app);
    const from = daysFromNow(20).toISOString();

    const response = await request(app)
      .get(`/api/events/search?from=${encodeURIComponent(from)}`)
      .set(bearer(user.token));

    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].eventCode).toBe('SUMMIT-1');
  });

  it('rejects an inverted date range', async () => {
    const user = await loginAsUser(app);
    const from = daysFromNow(30).toISOString();
    const to = daysFromNow(10).toISOString();

    const response = await request(app)
      .get(`/api/events/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .set(bearer(user.token));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an inverted price range', async () => {
    const user = await loginAsUser(app);

    const response = await request(app)
      .get('/api/events/search?minPrice=300&maxPrice=100')
      .set(bearer(user.token));

    expect(response.status).toBe(400);
  });

  it('returns an empty list when nothing matches', async () => {
    const user = await loginAsUser(app);

    const response = await request(app)
      .get('/api/events/search?q=does-not-exist')
      .set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.events).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });
});

describe('GET /api/events/:id', () => {
  it('returns a single event', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent();

    const response = await request(app).get(`/api/events/${event.id}`).set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.event.id).toBe(event.id);
  });

  it('keeps past events retrievable by id', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ eventDate: daysFromNow(-10) });

    const response = await request(app).get(`/api/events/${event.id}`).set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.event.id).toBe(event.id);
  });

  it('returns 404 for an unknown id', async () => {
    const user = await loginAsUser(app);

    const response = await request(app)
      .get(`/api/events/${randomUUID()}`)
      .set(bearer(user.token));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for a malformed id', async () => {
    const user = await loginAsUser(app);

    await request(app).get('/api/events/not-a-uuid').set(bearer(user.token)).expect(400);
  });
});

describe('PUT /api/events/:id', () => {
  it('updates an event as an admin', async () => {
    const admin = await loginAsAdmin(app);
    const event = await createEvent();

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set(bearer(admin.token))
      .send({ name: 'Renamed Gala', ticketPrice: 120 });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ name: 'Renamed Gala', ticketPrice: 120 });

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.name).toBe('Renamed Gala');
  });

  it('allows keeping its own event code', async () => {
    const admin = await loginAsAdmin(app);
    const event = await createEvent({ eventCode: 'KEEP-CODE' });

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set(bearer(admin.token))
      .send({ eventCode: 'KEEP-CODE', name: 'Still mine' });

    expect(response.status).toBe(200);
  });

  it('rejects a code owned by another event', async () => {
    const admin = await loginAsAdmin(app);
    const event = await createEvent({ eventCode: 'MINE-1' });
    await createEvent({ eventCode: 'TAKEN-1' });

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set(bearer(admin.token))
      .send({ eventCode: 'TAKEN-1' });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toContain('TAKEN-1');
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.eventCode).toBe('MINE-1');
  });

  it('rejects a past date', async () => {
    const admin = await loginAsAdmin(app);
    const event = await createEvent();

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set(bearer(admin.token))
      .send({ eventDate: daysFromNow(-2).toISOString() });

    expect(response.status).toBe(400);
  });

  it('returns 404 for an unknown id', async () => {
    const admin = await loginAsAdmin(app);

    await request(app)
      .put(`/api/events/${randomUUID()}`)
      .set(bearer(admin.token))
      .send({ name: 'Nope' })
      .expect(404);
  });

  it('forbids a normal user', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent();

    await request(app)
      .put(`/api/events/${event.id}`)
      .set(bearer(user.token))
      .send({ name: 'Hacked' })
      .expect(403);
  });
});

describe('DELETE /api/events/:id', () => {
  it('deletes an event as an admin', async () => {
    const admin = await loginAsAdmin(app);
    const event = await createEvent();

    await request(app).delete(`/api/events/${event.id}`).set(bearer(admin.token)).expect(204);

    await expect(prisma.event.count()).resolves.toBe(0);
  });

  it('refuses to delete an event with active bookings', async () => {
    const admin = await loginAsAdmin(app);
    const user = await loginAsUser(app);
    const event = await createEvent();
    await prisma.booking.create({
      data: {
        userId: user.user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: '100.00',
      },
    });

    const response = await request(app)
      .delete(`/api/events/${event.id}`)
      .set(bearer(admin.token));

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/active bookings/i);
    await expect(prisma.event.count()).resolves.toBe(1);
  });

  it('returns 404 for an unknown id', async () => {
    const admin = await loginAsAdmin(app);

    await request(app).delete(`/api/events/${randomUUID()}`).set(bearer(admin.token)).expect(404);
  });

  it('forbids a normal user', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent();

    await request(app).delete(`/api/events/${event.id}`).set(bearer(user.token)).expect(403);
    await expect(prisma.event.count()).resolves.toBe(1);
  });
});
