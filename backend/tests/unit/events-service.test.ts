import type { EventCategory } from '@prisma/client';
import { EventsService } from '../../src/modules/events/events.service';
import type {
  CreateEventInput,
  EventRecord,
  EventRepository,
  PaginatedEvents,
  Pagination,
} from '../../src/modules/events/event.types';
import { BadRequestError, ConflictError, NotFoundError } from '../../src/common/errors/app-error';

const NOW = new Date('2026-06-01T12:00:00.000Z');

function record(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'event-1',
    eventCode: 'GALA-2026',
    name: 'Winter Gala',
    venue: 'Grand Hall',
    category: 'CONCERT' as EventCategory,
    eventDate: new Date('2026-07-01T12:00:00.000Z'),
    ticketPrice: 99.5,
    seatsAvailable: 100,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function paginate(items: EventRecord[], pagination: Pagination): PaginatedEvents {
  const start = (pagination.page - 1) * pagination.limit;
  return { items: items.slice(start, start + pagination.limit), total: items.length };
}

class FakeEventRepository implements EventRepository {
  events: EventRecord[] = [];
  activeBookings = 0;
  created = 0;
  updated: Array<{ id: string; data: unknown }> = [];
  deleted: string[] = [];
  seatsAdded: Array<{ id: string; seats: number }> = [];

  async findUpcoming(pagination: Pagination): Promise<PaginatedEvents> {
    return paginate(this.events, pagination);
  }

  async search(_filters: unknown, pagination: Pagination): Promise<PaginatedEvents> {
    return paginate(this.events, pagination);
  }

  async findById(id: string): Promise<EventRecord | null> {
    return this.events.find((event) => event.id === id) ?? null;
  }

  async findByCode(eventCode: string): Promise<EventRecord | null> {
    return this.events.find((event) => event.eventCode === eventCode) ?? null;
  }

  async create(data: CreateEventInput): Promise<EventRecord> {
    this.created += 1;
    const event = record({ id: `event-${this.events.length + 1}`, ...data });
    this.events.push(event);
    return event;
  }

  async update(id: string, data: Partial<CreateEventInput>): Promise<EventRecord> {
    this.updated.push({ id, data });
    const index = this.events.findIndex((event) => event.id === id);
    const next = { ...this.events[index], ...data } as EventRecord;
    this.events[index] = next;
    return next;
  }

  async delete(id: string): Promise<void> {
    this.deleted.push(id);
  }

  async countActiveBookings(): Promise<number> {
    return this.activeBookings;
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    this.seatsAdded.push({ id, seats });
    const current = this.events.find((event) => event.id === id);
    if (!current) {
      throw new Error(`Unknown event ${id}`);
    }
    const next = { ...current, seatsAvailable: current.seatsAvailable + seats };
    this.events[this.events.indexOf(current)] = next;
    return next;
  }
}

describe('EventsService', () => {
  let repository: FakeEventRepository;
  let service: EventsService;

  beforeEach(() => {
    repository = new FakeEventRepository();
    repository.events = [record()];
    service = new EventsService(repository, () => NOW);
  });

  describe('create', () => {
    const input: CreateEventInput = {
      eventCode: '  gala-2027 ',
      name: '  Summer Gala ',
      venue: '  Open Air ',
      category: 'CONCERT',
      eventDate: new Date('2026-08-01T18:00:00.000Z'),
      ticketPrice: 45,
      seatsAvailable: 200,
    };

    it('normalises the event code and trims text fields', async () => {
      const event = await service.create(input);

      expect(event.eventCode).toBe('GALA-2027');
      expect(event.name).toBe('Summer Gala');
      expect(event.venue).toBe('Open Air');
    });

    it('rejects a duplicate event code with a clear error', async () => {
      await expect(service.create({ ...input, eventCode: 'gala-2026' })).rejects.toBeInstanceOf(
        ConflictError,
      );
      await expect(service.create({ ...input, eventCode: 'gala-2026' })).rejects.toThrow(
        /GALA-2026/,
      );
      expect(repository.created).toBe(0);
    });

    it('rejects an event that starts in the past', async () => {
      await expect(
        service.create({ ...input, eventDate: new Date('2026-05-31T12:00:00.000Z') }),
      ).rejects.toBeInstanceOf(BadRequestError);
      expect(repository.created).toBe(0);
    });
  });

  describe('update', () => {
    beforeEach(() => {
      repository.events = [
        record({ id: 'event-1', eventCode: 'GALA-2026' }),
        record({ id: 'event-2', eventCode: 'SUMMIT-2026', name: 'Summit' }),
      ];
    });

    it('rejects an unknown event', async () => {
      await expect(service.update('missing', { name: 'New name' })).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it('rejects a code that belongs to another event', async () => {
      await expect(service.update('event-1', { eventCode: 'summit-2026' })).rejects.toBeInstanceOf(
        ConflictError,
      );
      expect(repository.updated).toHaveLength(0);
    });

    it('allows an event to keep its own code', async () => {
      const updated = await service.update('event-1', { eventCode: 'gala-2026', name: 'Renamed' });

      expect(updated.eventCode).toBe('GALA-2026');
      expect(updated.name).toBe('Renamed');
    });

    it('rejects moving the date into the past', async () => {
      await expect(
        service.update('event-1', { eventDate: new Date('2026-05-01T00:00:00.000Z') }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });
  });

  describe('remove', () => {
    it('rejects an unknown event', async () => {
      await expect(service.remove('missing')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('refuses to delete an event with active bookings', async () => {
      repository.activeBookings = 2;

      await expect(service.remove('event-1')).rejects.toThrow(/active bookings/i);
      expect(repository.deleted).toHaveLength(0);
    });

    it('deletes an event without active bookings', async () => {
      await service.remove('event-1');

      expect(repository.deleted).toEqual(['event-1']);
    });
  });

  describe('addSeats', () => {
    it('rejects an unknown event', async () => {
      await expect(service.addSeats('missing', 10)).rejects.toBeInstanceOf(NotFoundError);
      expect(repository.seatsAdded).toHaveLength(0);
    });

    it('adds seats and returns the updated event', async () => {
      const updated = await service.addSeats('event-1', 25);

      expect(updated.seatsAvailable).toBe(125);
      expect(repository.seatsAdded).toEqual([{ id: 'event-1', seats: 25 }]);
    });
  });

  describe('listing', () => {
    it('computes pagination metadata and skip offsets', async () => {
      repository.events = Array.from({ length: 5 }, (_, index) =>
        record({ id: `event-${index}`, eventCode: `CODE-${index}` }),
      );

      const first = await service.listUpcoming({ page: 1, limit: 2 });
      const second = await service.listUpcoming({ page: 2, limit: 2 });

      expect(first.items).toHaveLength(2);
      expect(first.meta).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3 });
      expect(second.items).toHaveLength(2);
      expect(second.items[0]?.id).toBe('event-2');
    });
  });
});
