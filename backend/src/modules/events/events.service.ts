import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors/app-error';
import type {
  CreateEventInput,
  EventFilters,
  EventPage,
  EventRecord,
  EventRepository,
  Pagination,
  UpdateEventInput,
} from './event.types';

/**
 * Event rules, independent of HTTP and Prisma.
 *
 * `now` is injected so "must be in the future" is deterministic in tests
 * instead of racing the system clock.
 */
export class EventsService {
  constructor(
    private readonly repository: EventRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  listUpcoming(pagination: Pagination): Promise<EventPage> {
    return this.collect(this.repository.findUpcoming(pagination, this.now()), pagination);
  }

  search(filters: EventFilters, pagination: Pagination): Promise<EventPage> {
    return this.collect(this.repository.search(filters, pagination, this.now()), pagination);
  }

  async getById(id: string): Promise<EventRecord> {
    const event = await this.repository.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    return event;
  }

  async create(input: CreateEventInput): Promise<EventRecord> {
    const data = normaliseCreate(input);

    this.assertFuture(data.eventDate);
    await this.assertCodeAvailable(data.eventCode);

    return this.repository.create(data);
  }

  async update(id: string, input: UpdateEventInput): Promise<EventRecord> {
    const existing = await this.getById(id);
    const data: UpdateEventInput = { ...input };

    if (data.eventCode !== undefined) {
      data.eventCode = normaliseCode(data.eventCode);
      await this.assertCodeAvailable(data.eventCode, existing.id);
    }
    if (data.name !== undefined) {
      data.name = data.name.trim();
    }
    if (data.venue !== undefined) {
      data.venue = data.venue.trim();
    }
    if (data.eventDate !== undefined) {
      this.assertFuture(data.eventDate);
    }

    return this.repository.update(id, data);
  }

  /** Inventory adjustment. Allowed for past events too: it is not a sale. */
  async addSeats(id: string, seats: number): Promise<EventRecord> {
    await this.getById(id);
    return this.repository.addSeats(id, seats);
  }

  async remove(id: string): Promise<void> {
    await this.getById(id);

    const activeBookings = await this.repository.countActiveBookings(id);
    if (activeBookings > 0) {
      throw new ConflictError(
        `Event still has ${activeBookings} active bookings. Cancel them before deleting the event.`,
      );
    }

    await this.repository.delete(id);
  }

  private async collect(
    pending: Promise<{ items: EventRecord[]; total: number }>,
    pagination: Pagination,
  ): Promise<EventPage> {
    const { items, total } = await pending;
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

  private assertFuture(eventDate: Date): void {
    if (eventDate.getTime() <= this.now().getTime()) {
      throw new BadRequestError('Event date must be in the future');
    }
  }

  /**
   * Friendly duplicate check. The database unique index is the real guarantee —
   * the repository maps its violation to the same 409 under concurrency.
   */
  private async assertCodeAvailable(eventCode: string, ignoreId?: string): Promise<void> {
    const existing = await this.repository.findByCode(eventCode);
    if (existing && existing.id !== ignoreId) {
      throw new ConflictError(`Event code "${eventCode}" is already in use`);
    }
  }
}

export function normaliseCode(eventCode: string): string {
  return eventCode.trim().toUpperCase();
}

function normaliseCreate(input: CreateEventInput): CreateEventInput {
  return {
    ...input,
    eventCode: normaliseCode(input.eventCode),
    name: input.name.trim(),
    venue: input.venue.trim(),
  };
}
