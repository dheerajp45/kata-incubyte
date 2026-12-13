import type { BookingStatus, EventCategory } from '@prisma/client';
import { BookingsService } from '../../src/modules/bookings/bookings.service';
import type {
  BookingRecord,
  BookingWithEvent,
  BookingsRepository,
  EventSummary,
  ReserveInput,
  ReserveOutcome,
} from '../../src/modules/bookings/booking.types';
import type {
  EventRecord,
  PaginatedEvents,
  Pagination,
} from '../../src/modules/events/event.types';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../src/common/errors/app-error';

const NOW = new Date('2026-06-01T12:00:00.000Z');

function event(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'event-1',
    eventCode: 'GALA-2026',
    name: 'Winter Gala',
    venue: 'Grand Hall',
    category: 'CONCERT' as EventCategory,
    eventDate: new Date('2026-07-01T12:00:00.000Z'),
    ticketPrice: 99.5,
    seatsAvailable: 10,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function summary(overrides: Partial<EventSummary> = {}): EventSummary {
  return {
    id: 'event-1',
    eventCode: 'GALA-2026',
    name: 'Winter Gala',
    venue: 'Grand Hall',
    eventDate: new Date('2026-07-01T12:00:00.000Z'),
    ticketPrice: 99.5,
    ...overrides,
  };
}

function booking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 'booking-1',
    userId: 'user-1',
    eventId: 'event-1',
    tickets: 2,
    totalPrice: 199,
    status: 'CONFIRMED' as BookingStatus,
    bookedAt: NOW,
    cancelledAt: null,
    event: summary(),
    ...overrides,
  };
}

class FakeBookingsRepository implements BookingsRepository {
  events = new Map<string, EventRecord>();
  bookings: BookingWithEvent[] = [];
  reserveOutcome: ReserveOutcome | null = null;
  reserved: ReserveInput[] = [];
  cancelResult: BookingWithEvent | null = booking({
    status: 'CANCELLED',
    cancelledAt: new Date('2026-06-02T09:00:00.000Z'),
  });
  cancelled: Array<{ id: string; userId: string; now: Date }> = [];
  page: { items: BookingWithEvent[]; total: number } = { items: [], total: 0 };

  async findEventById(id: string): Promise<EventRecord | null> {
    return this.events.get(id) ?? null;
  }

  async reserve(input: ReserveInput): Promise<ReserveOutcome> {
    this.reserved.push(input);
    if (this.reserveOutcome) {
      return this.reserveOutcome;
    }
    return {
      status: 'BOOKED',
      booking: booking({
        id: `booking-${this.reserved.length}`,
        userId: input.userId,
        eventId: input.eventId,
        tickets: input.tickets,
        totalPrice: input.totalPrice,
        bookedAt: input.now,
      }),
    };
  }

  async findByUser(
    _userId: string,
    _pagination: Pagination,
  ): Promise<{ items: BookingWithEvent[]; total: number }> {
    return this.page;
  }

  async findById(id: string): Promise<BookingWithEvent | null> {
    return this.bookings.find((item) => item.id === id) ?? null;
  }

  async cancel(id: string, userId: string, now: Date): Promise<BookingWithEvent | null> {
    this.cancelled.push({ id, userId, now });
    return this.cancelResult;
  }
}

describe('BookingsService', () => {
  let repository: FakeBookingsRepository;
  let service: BookingsService;

  beforeEach(() => {
    repository = new FakeBookingsRepository();
    repository.events.set('event-1', event());
    service = new BookingsService(repository, () => NOW);
  });

  describe('book', () => {
    it('books tickets and snapshots the total price', async () => {
      const result = await service.book('user-1', 'event-1', 3);

      expect(result.status).toBe('CONFIRMED');
      expect(repository.reserved).toHaveLength(1);
      expect(repository.reserved[0]).toEqual({
        eventId: 'event-1',
        userId: 'user-1',
        tickets: 3,
        totalPrice: 298.5,
        now: NOW,
      });
    });

    it('rounds the total price to two decimals', async () => {
      repository.events.set('event-1', event({ ticketPrice: 19.99 }));

      await service.book('user-1', 'event-1', 3);

      expect(repository.reserved[0]?.totalPrice).toBe(59.97);
    });

    it('rejects an unknown event', async () => {
      await expect(service.book('user-1', 'missing', 1)).rejects.toBeInstanceOf(NotFoundError);
      expect(repository.reserved).toHaveLength(0);
    });

    it('rejects an event that has already started', async () => {
      repository.events.set('event-1', event({ eventDate: new Date('2026-05-01T00:00:00.000Z') }));

      await expect(service.book('user-1', 'event-1', 1)).rejects.toBeInstanceOf(BadRequestError);
      expect(repository.reserved).toHaveLength(0);
    });

    it('rejects more tickets than the event has left', async () => {
      repository.events.set('event-1', event({ seatsAvailable: 2 }));

      await expect(service.book('user-1', 'event-1', 3)).rejects.toBeInstanceOf(ConflictError);
      await expect(service.book('user-1', 'event-1', 3)).rejects.toThrow(/2 seat/i);
      expect(repository.reserved).toHaveLength(0);
    });

    it('maps a lost race for the last seats to a conflict', async () => {
      repository.reserveOutcome = { status: 'NOT_ENOUGH_SEATS', available: 1 };

      await expect(service.book('user-1', 'event-1', 2)).rejects.toBeInstanceOf(ConflictError);
      await expect(service.book('user-1', 'event-1', 2)).rejects.toThrow(/1 seat/i);
    });

    it('maps an event that started mid-request to a bad request', async () => {
      repository.reserveOutcome = { status: 'EVENT_STARTED' };

      await expect(service.book('user-1', 'event-1', 1)).rejects.toBeInstanceOf(BadRequestError);
    });

    it('maps an event deleted mid-request to a not found', async () => {
      repository.reserveOutcome = { status: 'EVENT_NOT_FOUND' };

      await expect(service.book('user-1', 'event-1', 1)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('listMine', () => {
    it('returns the caller bookings with pagination metadata', async () => {
      repository.page = { items: [booking()], total: 5 };

      const page = await service.listMine('user-1', { page: 2, limit: 2 });

      expect(page.items).toHaveLength(1);
      expect(page.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
    });
  });

  describe('cancel', () => {
    beforeEach(() => {
      repository.bookings = [booking()];
    });

    it('rejects an unknown booking', async () => {
      await expect(service.cancel('user-1', 'missing')).rejects.toBeInstanceOf(NotFoundError);
      expect(repository.cancelled).toHaveLength(0);
    });

    it("refuses to cancel someone else's booking", async () => {
      repository.bookings = [booking({ userId: 'someone-else' })];

      await expect(service.cancel('user-1', 'booking-1')).rejects.toBeInstanceOf(ForbiddenError);
      expect(repository.cancelled).toHaveLength(0);
    });

    it('rejects a booking that is already cancelled', async () => {
      repository.bookings = [booking({ status: 'CANCELLED' })];

      await expect(service.cancel('user-1', 'booking-1')).rejects.toBeInstanceOf(ConflictError);
      expect(repository.cancelled).toHaveLength(0);
    });

    it('rejects cancelling after the event has started', async () => {
      repository.bookings = [
        booking({ event: summary({ eventDate: new Date('2026-05-01T00:00:00.000Z') }) }),
      ];

      await expect(service.cancel('user-1', 'booking-1')).rejects.toBeInstanceOf(BadRequestError);
      expect(repository.cancelled).toHaveLength(0);
    });

    it('cancels as the owner and returns the cancelled booking', async () => {
      const result = await service.cancel('user-1', 'booking-1');

      expect(result.status).toBe('CANCELLED');
      expect(repository.cancelled).toEqual([{ id: 'booking-1', userId: 'user-1', now: NOW }]);
    });

    it('maps a lost race (already cancelled) to a conflict', async () => {
      repository.cancelResult = null;

      await expect(service.cancel('user-1', 'booking-1')).rejects.toBeInstanceOf(ConflictError);
    });
  });
});
