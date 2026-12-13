import type { Booking, Event, PrismaClient } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import type { EventRecord } from '../events/event.types';
import type {
  BookingWithEvent,
  BookingsRepository,
  Pagination,
  ReserveInput,
  ReserveOutcome,
} from './booking.types';

function toEventRecord(row: Event): EventRecord {
  return {
    id: row.id,
    eventCode: row.eventCode,
    name: row.name,
    venue: row.venue,
    category: row.category,
    eventDate: row.eventDate,
    ticketPrice: row.ticketPrice.toNumber(),
    seatsAvailable: row.seatsAvailable,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toBooking(row: Booking & { event: Event }): BookingWithEvent {
  return {
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    tickets: row.tickets,
    totalPrice: row.totalPrice.toNumber(),
    status: row.status,
    bookedAt: row.bookedAt,
    cancelledAt: row.cancelledAt,
    event: {
      id: row.event.id,
      eventCode: row.event.eventCode,
      name: row.event.name,
      venue: row.event.venue,
      eventDate: row.event.eventDate,
      ticketPrice: row.event.ticketPrice.toNumber(),
    },
  };
}

export class PrismaBookingsRepository implements BookingsRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  async findEventById(eventId: string): Promise<EventRecord | null> {
    const row = await this.db.event.findUnique({ where: { id: eventId } });
    return row ? toEventRecord(row) : null;
  }

  /**
   * The decrement uses `WHERE seatsAvailable >= tickets` inside a transaction,
   * so two concurrent bookings for the same last seat cannot both succeed:
   * PostgreSQL serialises the row update and the loser matches zero rows.
   */
  async reserve(input: ReserveInput): Promise<ReserveOutcome> {
    return this.db.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: input.eventId } });

      if (!event) {
        return { status: 'EVENT_NOT_FOUND' };
      }

      if (event.eventDate.getTime() <= input.now.getTime()) {
        return { status: 'EVENT_STARTED' };
      }

      const decremented = await tx.event.updateMany({
        where: { id: input.eventId, seatsAvailable: { gte: input.tickets } },
        data: { seatsAvailable: { decrement: input.tickets } },
      });

      if (decremented.count === 0) {
        return { status: 'NOT_ENOUGH_SEATS', available: event.seatsAvailable };
      }

      const booking = await tx.booking.create({
        data: {
          userId: input.userId,
          eventId: input.eventId,
          tickets: input.tickets,
          totalPrice: input.totalPrice,
          bookedAt: input.now,
        },
        include: { event: true },
      });

      return { status: 'BOOKED', booking: toBooking(booking) };
    });
  }

  async findByUser(
    userId: string,
    pagination: Pagination,
  ): Promise<{ items: BookingWithEvent[]; total: number }> {
    const skip = (pagination.page - 1) * pagination.limit;

    const [rows, total] = await this.db.$transaction([
      this.db.booking.findMany({
        where: { userId },
        include: { event: true },
        orderBy: { bookedAt: 'desc' },
        skip,
        take: pagination.limit,
      }),
      this.db.booking.count({ where: { userId } }),
    ]);

    return { items: rows.map(toBooking), total };
  }

  async findById(id: string): Promise<BookingWithEvent | null> {
    const row = await this.db.booking.findUnique({ where: { id }, include: { event: true } });
    return row ? toBooking(row) : null;
  }

  /**
   * Cancellation flips the status with a conditional update first, then returns
   * the seats. The conditional write is what makes a double cancel impossible:
   * only one request can observe CONFIRMED.
   */
  async cancel(id: string, userId: string, now: Date): Promise<BookingWithEvent | null> {
    return this.db.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id },
        include: { event: true },
      });

      if (!booking) {
        return null;
      }

      const updated = await tx.booking.updateMany({
        where: { id, userId, status: 'CONFIRMED' },
        data: { status: 'CANCELLED', cancelledAt: now },
      });

      if (updated.count === 0) {
        return null;
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      const cancelled = await tx.booking.findUniqueOrThrow({
        where: { id },
        include: { event: true },
      });

      return toBooking(cancelled);
    });
  }
}
