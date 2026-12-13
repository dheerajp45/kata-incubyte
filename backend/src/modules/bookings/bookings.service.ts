import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../common/errors/app-error';
import type {
  BookingPage,
  BookingWithEvent,
  BookingsRepository,
  Pagination,
} from './booking.types';

/**
 * Booking rules, independent of HTTP and Prisma.
 *
 * `now` is injected so "the event has not started yet" is deterministic in
 * tests instead of racing the system clock.
 */
export class BookingsService {
  constructor(
    private readonly repository: BookingsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async book(userId: string, eventId: string, tickets: number): Promise<BookingWithEvent> {
    const event = await this.repository.findEventById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    const now = this.now();
    if (event.eventDate.getTime() <= now.getTime()) {
      throw new BadRequestError('This event has already started and can no longer be booked');
    }

    if (tickets > event.seatsAvailable) {
      throw new ConflictError(`Only ${event.seatsAvailable} seat(s) remain for this event`);
    }

    const totalPrice = roundMoney(event.ticketPrice * tickets);
    const outcome = await this.repository.reserve({ eventId, userId, tickets, totalPrice, now });

    switch (outcome.status) {
      case 'BOOKED':
        return outcome.booking;
      case 'EVENT_NOT_FOUND':
        throw new NotFoundError('Event not found');
      case 'EVENT_STARTED':
        throw new BadRequestError('This event has already started and can no longer be booked');
      case 'NOT_ENOUGH_SEATS':
        throw new ConflictError(`Only ${outcome.available} seat(s) remain for this event`);
    }
  }

  async listMine(userId: string, pagination: Pagination): Promise<BookingPage> {
    const { items, total } = await this.repository.findByUser(userId, pagination);
    return {
      items,
      meta: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  async cancel(userId: string, bookingId: string): Promise<BookingWithEvent> {
    const booking = await this.repository.findById(bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }

    if (booking.status !== 'CONFIRMED') {
      throw new ConflictError('This booking has already been cancelled');
    }

    const now = this.now();
    if (booking.event.eventDate.getTime() <= now.getTime()) {
      throw new BadRequestError('This event has already started; bookings can no longer be cancelled');
    }

    const cancelled = await this.repository.cancel(bookingId, userId, now);
    if (!cancelled) {
      throw new ConflictError('This booking has already been cancelled');
    }

    return cancelled;
  }
}

/** Rounds to the two decimal places the database stores. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
