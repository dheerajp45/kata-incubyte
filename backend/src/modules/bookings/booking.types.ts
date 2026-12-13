import type { BookingStatus } from '@prisma/client';
import type { EventRecord } from '../events/event.types';

/** The slice of an event a booking response needs. */
export interface EventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  eventDate: Date;
  ticketPrice: number;
}

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
}

export interface BookingWithEvent extends BookingRecord {
  event: EventSummary;
}

export interface Pagination {
  page: number;
  limit: number;
}

/** What the service returns for `/bookings/me`. */
export interface BookingPage {
  items: BookingWithEvent[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ReserveInput {
  eventId: string;
  userId: string;
  tickets: number;
  /** Price for the whole booking, calculated from the event at booking time. */
  totalPrice: number;
  now: Date;
}

/**
 * The repository owns the seat decrement because it must happen in the same
 * transaction as the insert. Outcomes instead of exceptions keep the race
 * conditions explicit for the service to translate into HTTP statuses.
 */
export type ReserveOutcome =
  | { status: 'BOOKED'; booking: BookingWithEvent }
  | { status: 'EVENT_NOT_FOUND' }
  | { status: 'EVENT_STARTED' }
  | { status: 'NOT_ENOUGH_SEATS'; available: number };

/** Persistence port for bookings. Implemented by Prisma, faked in unit tests. */
export interface BookingsRepository {
  findEventById(eventId: string): Promise<EventRecord | null>;
  reserve(input: ReserveInput): Promise<ReserveOutcome>;
  findByUser(
    userId: string,
    pagination: Pagination,
  ): Promise<{ items: BookingWithEvent[]; total: number }>;
  findById(id: string): Promise<BookingWithEvent | null>;
  /** Atomically cancels a confirmed booking and returns its seats, or null if it lost a race. */
  cancel(id: string, userId: string, now: Date): Promise<BookingWithEvent | null>;
}
