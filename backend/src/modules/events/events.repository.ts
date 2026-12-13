import { Prisma, type Event, type PrismaClient } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../common/errors/app-error';
import { prisma } from '../../lib/prisma';
import type {
  CreateEventInput,
  EventFilters,
  EventRecord,
  EventRepository,
  PaginatedEvents,
  Pagination,
  UpdateEventInput,
} from './event.types';

/**
 * Translates domain filters into a Prisma `where` clause.
 *
 * Extracted as a pure function so the search logic (the part that is easy to
 * get subtly wrong) is unit tested without touching a database.
 */
export function buildEventWhere(filters: EventFilters, now: Date): Prisma.EventWhereInput {
  const where: Prisma.EventWhereInput = { eventDate: { gt: now } };

  if (filters.q) {
    where.OR = [
      { name: { contains: filters.q, mode: 'insensitive' } },
      { venue: { contains: filters.q, mode: 'insensitive' } },
    ];
  }

  if (filters.category) {
    where.category = filters.category;
  }

  const dateFilter: Prisma.DateTimeFilter = { gt: now };
  if (filters.from) dateFilter.gte = filters.from;
  if (filters.to) dateFilter.lte = filters.to;
  where.eventDate = dateFilter;

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
    };
  }

  return where;
}

/** Widens Prisma's Decimal and strips ORM-only fields. */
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

function isUniqueViolation(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export class PrismaEventsRepository implements EventRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  findUpcoming(pagination: Pagination, now: Date): Promise<PaginatedEvents> {
    return this.findMany(buildEventWhere({}, now), pagination);
  }

  search(filters: EventFilters, pagination: Pagination, now: Date): Promise<PaginatedEvents> {
    return this.findMany(buildEventWhere(filters, now), pagination);
  }

  async findById(id: string): Promise<EventRecord | null> {
    const row = await this.db.event.findUnique({ where: { id } });
    return row ? toEventRecord(row) : null;
  }

  async findByCode(eventCode: string): Promise<EventRecord | null> {
    const row = await this.db.event.findUnique({ where: { eventCode } });
    return row ? toEventRecord(row) : null;
  }

  async create(data: CreateEventInput): Promise<EventRecord> {
    try {
      const row = await this.db.event.create({ data });
      return toEventRecord(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError(`Event code "${data.eventCode}" is already in use`);
      }
      throw error;
    }
  }

  async update(id: string, data: UpdateEventInput): Promise<EventRecord> {
    try {
      const row = await this.db.event.update({ where: { id }, data });
      return toEventRecord(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError(`Event code "${data.eventCode}" is already in use`);
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('Event not found');
      }
      throw error;
    }
  }

  /**
   * Cancelled bookings are deleted with the event (they no longer carry value).
   * A confirmed booking causes a foreign-key violation, which is mapped to a
   * conflict — a second safety net behind the service's pre-check.
   */
  async delete(id: string): Promise<void> {
    try {
      await this.db.$transaction([
        this.db.booking.deleteMany({ where: { eventId: id, status: 'CANCELLED' } }),
        this.db.event.delete({ where: { id } }),
      ]);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('Event not found');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictError('Event has active bookings. Cancel them before deleting the event.');
      }
      throw error;
    }
  }

  async countActiveBookings(eventId: string): Promise<number> {
    return this.db.booking.count({ where: { eventId, status: 'CONFIRMED' } });
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    try {
      const row = await this.db.event.update({
        where: { id },
        data: { seatsAvailable: { increment: seats } },
      });
      return toEventRecord(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundError('Event not found');
      }
      throw error;
    }
  }

  private async findMany(
    where: Prisma.EventWhereInput,
    pagination: Pagination,
  ): Promise<PaginatedEvents> {
    const skip = (pagination.page - 1) * pagination.limit;

    const [rows, total] = await this.db.$transaction([
      this.db.event.findMany({
        where,
        orderBy: { eventDate: 'asc' },
        skip,
        take: pagination.limit,
      }),
      this.db.event.count({ where }),
    ]);

    return { items: rows.map(toEventRecord), total };
  }
}
