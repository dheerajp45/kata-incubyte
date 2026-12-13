import { describe, expect, it } from 'vitest';
import { canCancelBooking } from './bookings';
import type { Booking } from '@/types/api';

function booking(overrides: Partial<Booking> = {}, eventDate = '2099-01-20T18:30:00.000Z'): Booking {
  return {
    id: 'booking-1',
    tickets: 2,
    totalPrice: 199,
    status: 'CONFIRMED',
    bookedAt: '2026-12-13T10:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'event-1',
      eventCode: 'GALA-2026',
      name: 'Winter Gala',
      venue: 'Grand Hall',
      eventDate,
      ticketPrice: 99.5,
    },
    ...overrides,
  };
}

describe('canCancelBooking', () => {
  it('allows a confirmed booking for an event in the future', () => {
    expect(canCancelBooking(booking())).toBe(true);
  });

  it('refuses an already cancelled booking', () => {
    expect(canCancelBooking(booking({ status: 'CANCELLED' }))).toBe(false);
  });

  it('refuses a booking for an event that has started', () => {
    expect(canCancelBooking(booking({}, '2020-01-01T18:30:00.000Z'))).toBe(false);
  });

  it('refuses at the exact start time', () => {
    const now = new Date('2099-01-20T18:30:00.000Z');

    expect(canCancelBooking(booking(), now)).toBe(false);
  });
});
