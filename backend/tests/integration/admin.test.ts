import request from 'supertest';
import { createApp } from '../../src/app';
import { bearer, loginAsAdmin, loginAsUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/db';
import { createEvent, daysFromNow } from '../helpers/factories';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('GET /api/admin/summary', () => {
  it('counts events, upcoming events, seats and confirmed bookings', async () => {
    const admin = await loginAsAdmin(app);
    const user = await loginAsUser(app);

    const first = await createEvent({
      eventCode: 'FIRST-1',
      eventDate: daysFromNow(10),
      seatsAvailable: 10,
    });
    await createEvent({
      eventCode: 'SECOND-2',
      eventDate: daysFromNow(20),
      seatsAvailable: 5,
    });
    await createEvent({
      eventCode: 'PAST-3',
      eventDate: daysFromNow(-2),
      seatsAvailable: 7,
    });

    await request(app)
      .post(`/api/events/${first.id}/book`)
      .set(bearer(user.token))
      .send({ tickets: 2 })
      .expect(201);

    const response = await request(app)
      .get('/api/admin/summary')
      .set(bearer(admin.token))
      .expect(200);

    expect(response.body.summary).toEqual({
      events: 3,
      upcoming: 2,
      seatsAvailable: 20,
      bookings: 1,
    });
  });

  it('drops cancelled bookings but keeps the returned seats', async () => {
    const admin = await loginAsAdmin(app);
    const user = await loginAsUser(app);
    const event = await createEvent({ seatsAvailable: 4 });

    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(bearer(user.token))
      .send({ tickets: 2 })
      .expect(201);

    await request(app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set(bearer(user.token))
      .expect(200);

    const response = await request(app)
      .get('/api/admin/summary')
      .set(bearer(admin.token))
      .expect(200);

    expect(response.body.summary).toEqual({
      events: 1,
      upcoming: 1,
      seatsAvailable: 4,
      bookings: 0,
    });
  });

  it('refuses a normal user', async () => {
    const user = await loginAsUser(app);

    await request(app).get('/api/admin/summary').set(bearer(user.token)).expect(403);
  });

  it('requires authentication', async () => {
    await request(app).get('/api/admin/summary').expect(401);
  });
});
