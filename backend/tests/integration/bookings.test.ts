import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { disconnectDatabase, resetDatabase } from '../helpers/db';
import { bearer, loginAsAdmin, loginAsUser, registerUser } from '../helpers/auth';
import { createEvent, daysFromNow } from '../helpers/factories';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

async function book(
  token: string,
  eventId: string,
  tickets: number,
): Promise<request.Response> {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set(bearer(token))
    .send({ tickets });
}

describe('POST /api/events/:id/book', () => {
  it('books tickets and decreases the seats atomically', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ ticketPrice: 99.5, seatsAvailable: 10 });

    const response = await book(user.token, event.id, 2);

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      tickets: 2,
      totalPrice: 199,
      status: 'CONFIRMED',
      event: { id: event.id, eventCode: event.eventCode, name: event.name },
    });
    expect(typeof response.body.booking.id).toBe('string');
    expect(response.body.booking.cancelledAt).toBeNull();
    expect(Date.parse(response.body.booking.bookedAt)).not.toBeNaN();

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(8);
    await expect(prisma.booking.count()).resolves.toBe(1);
  });

  it('keeps the price paid when the event price changes later', async () => {
    const admin = await loginAsAdmin(app);
    const user = await loginAsUser(app);
    const event = await createEvent({ ticketPrice: 50 });

    await book(user.token, event.id, 2).then((response) => expect(response.status).toBe(201));

    await request(app)
      .put(`/api/events/${event.id}`)
      .set(bearer(admin.token))
      .send({ ticketPrice: 500 })
      .expect(200);

    const mine = await request(app).get('/api/bookings/me').set(bearer(user.token));

    expect(mine.body.bookings[0].totalPrice).toBe(100);
    const stored = await prisma.booking.findFirstOrThrow();
    expect(stored.totalPrice.toNumber()).toBe(100);
  });

  it('allows booking the last seat', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ seatsAvailable: 1 });

    const response = await book(user.token, event.id, 1);

    expect(response.status).toBe(201);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(0);
  });

  it('rejects more tickets than available and leaves the seats untouched', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ seatsAvailable: 2 });

    const response = await book(user.token, event.id, 3);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
    expect(response.body.error.message).toMatch(/2 seat/i);

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(2);
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('rejects zero tickets', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent();

    const response = await book(user.token, event.id, 0);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const fields = response.body.error.details.map((detail: { field: string }) => detail.field);
    expect(fields).toContain('tickets');
  });

  it('rejects fractional tickets', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent();

    await book(user.token, event.id, 1.5).then((response) => expect(response.status).toBe(400));
  });

  it('rejects a past event', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ eventDate: daysFromNow(-1) });

    const response = await book(user.token, event.id, 1);

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/started|past|future/i);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(100);
    await expect(prisma.booking.count()).resolves.toBe(0);
  });

  it('returns 404 for an unknown event', async () => {
    const user = await loginAsUser(app);

    await book(user.token, randomUUID(), 1).then((response) => expect(response.status).toBe(404));
  });

  it('returns 400 for a malformed event id', async () => {
    const user = await loginAsUser(app);

    await request(app)
      .post('/api/events/not-a-uuid/book')
      .set(bearer(user.token))
      .send({ tickets: 1 })
      .expect(400);
  });

  it('requires authentication', async () => {
    const event = await createEvent();

    await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 }).expect(401);
  });

  it('cannot oversell the last seat under concurrent requests', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ seatsAvailable: 1 });

    const [first, second] = await Promise.all([
      book(user.token, event.id, 1),
      book(user.token, event.id, 1),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);

    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(0);
    await expect(prisma.booking.count()).resolves.toBe(1);
  });
});

describe('GET /api/bookings/me', () => {
  it('returns only the caller bookings, newest first, with event details', async () => {
    const user = await loginAsUser(app);
    const other = await registerUser(app, {
      name: 'Other Person',
      email: 'other@test.dev',
      password: 'other-password',
    });
    const first = await createEvent({ eventCode: 'FIRST', name: 'First Event' });
    const second = await createEvent({
      eventCode: 'SECOND',
      name: 'Second Event',
      venue: 'Main Stage',
    });
    const third = await createEvent({ eventCode: 'THIRD', name: 'Third Event' });

    await book(user.token, first.id, 1);
    await book(user.token, second.id, 2);
    await book(other.token, third.id, 1);

    await prisma.booking.updateMany({
      where: { eventId: first.id },
      data: { bookedAt: new Date('2026-05-01T10:00:00.000Z') },
    });
    await prisma.booking.updateMany({
      where: { eventId: second.id },
      data: { bookedAt: new Date('2026-05-02T10:00:00.000Z') },
    });

    const response = await request(app).get('/api/bookings/me').set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.bookings.map((item: { event: { eventCode: string } }) => item.event.eventCode)).toEqual([
      'SECOND',
      'FIRST',
    ]);
    expect(response.body.bookings[0]).toMatchObject({
      tickets: 2,
      status: 'CONFIRMED',
      event: { name: 'Second Event', venue: 'Main Stage' },
    });
    expect(response.body.meta).toEqual({ page: 1, limit: 12, total: 2, totalPages: 1 });
  });

  it('paginates the caller bookings', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ seatsAvailable: 100 });
    for (let index = 0; index < 3; index += 1) {
      await book(user.token, event.id, 1);
    }

    const response = await request(app)
      .get('/api/bookings/me?page=2&limit=2')
      .set(bearer(user.token));

    expect(response.body.bookings).toHaveLength(1);
    expect(response.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('requires authentication', async () => {
    await request(app).get('/api/bookings/me').expect(401);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels as the owner, restores the seats and stamps cancelledAt', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ seatsAvailable: 10 });
    const created = await book(user.token, event.id, 3);
    const bookingId = created.body.booking.id;

    const response = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.booking.status).toBe('CANCELLED');
    expect(Date.parse(response.body.booking.cancelledAt)).not.toBeNaN();

    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent?.seatsAvailable).toBe(10);
    const stored = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(stored?.status).toBe('CANCELLED');
  });

  it('refuses to cancel someone else booking', async () => {
    const owner = await loginAsUser(app);
    const intruder = await registerUser(app, {
      name: 'Intruder',
      email: 'intruder@test.dev',
      password: 'intruder-password',
    });
    const event = await createEvent({ seatsAvailable: 10 });
    const created = await book(owner.token, event.id, 2);
    const bookingId = created.body.booking.id;

    const response = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(bearer(intruder.token));

    expect(response.status).toBe(403);
    const stored = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(stored?.status).toBe('CONFIRMED');
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent?.seatsAvailable).toBe(8);
  });

  it('rejects cancelling twice without refunding twice', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ seatsAvailable: 10 });
    const created = await book(user.token, event.id, 2);
    const bookingId = created.body.booking.id;

    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(bearer(user.token))
      .expect(200);
    const second = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(bearer(user.token));

    expect(second.status).toBe(409);
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent?.seatsAvailable).toBe(10);
  });

  it('rejects cancelling after the event has started', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent({ seatsAvailable: 10 });
    const created = await book(user.token, event.id, 2);
    const bookingId = created.body.booking.id;

    await prisma.event.update({
      where: { id: event.id },
      data: { eventDate: daysFromNow(-1) },
    });

    const response = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(bearer(user.token));

    expect(response.status).toBe(400);
    const stored = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(stored?.status).toBe('CONFIRMED');
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent?.seatsAvailable).toBe(8);
  });

  it('returns 404 for an unknown booking', async () => {
    const user = await loginAsUser(app);

    await request(app)
      .post(`/api/bookings/${randomUUID()}/cancel`)
      .set(bearer(user.token))
      .expect(404);
  });

  it('returns 400 for a malformed booking id', async () => {
    const user = await loginAsUser(app);

    await request(app)
      .post('/api/bookings/not-a-uuid/cancel')
      .set(bearer(user.token))
      .expect(400);
  });

  it('requires authentication', async () => {
    await request(app).post(`/api/bookings/${randomUUID()}/cancel`).expect(401);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('adds seats as an admin', async () => {
    const admin = await loginAsAdmin(app);
    const event = await createEvent({ seatsAvailable: 10 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(bearer(admin.token))
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.event.seatsAvailable).toBe(60);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(60);
  });

  it('forbids a normal user', async () => {
    const user = await loginAsUser(app);
    const event = await createEvent();

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(bearer(user.token))
      .send({ seats: 5 });

    expect(response.status).toBe(403);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.seatsAvailable).toBe(100);
  });

  it('requires authentication', async () => {
    const event = await createEvent();

    await request(app).post(`/api/events/${event.id}/add-seats`).send({ seats: 5 }).expect(401);
  });

  it('rejects zero, negative and fractional seats', async () => {
    const admin = await loginAsAdmin(app);
    const event = await createEvent();

    for (const seats of [0, -5, 1.5]) {
      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(bearer(admin.token))
        .send({ seats });

      expect(response.status).toBe(400);
    }
  });

  it('returns 404 for an unknown event', async () => {
    const admin = await loginAsAdmin(app);

    await request(app)
      .post(`/api/events/${randomUUID()}/add-seats`)
      .set(bearer(admin.token))
      .send({ seats: 5 })
      .expect(404);
  });
});
