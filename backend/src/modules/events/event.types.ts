import type { EventCategory } from '@prisma/client';

/**
 * A domain event with money already widened to `number` and no Prisma types,
 * so controllers and tests never depend on the ORM.
 */
export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  eventDate: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventFilters {
  q?: string;
  category?: EventCategory;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface Pagination {
  page: number;
  limit: number;
}

export interface PaginatedEvents {
  items: EventRecord[];
  total: number;
}

/** What the service returns to the controller: data plus pagination metadata. */
export interface EventPage {
  items: EventRecord[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  eventDate: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventInput = Partial<CreateEventInput>;

/** Persistence port for events. Implemented by Prisma, faked in unit tests. */
export interface EventRepository {
  findUpcoming(pagination: Pagination, now: Date): Promise<PaginatedEvents>;
  search(filters: EventFilters, pagination: Pagination, now: Date): Promise<PaginatedEvents>;
  findById(id: string): Promise<EventRecord | null>;
  findByCode(eventCode: string): Promise<EventRecord | null>;
  create(data: CreateEventInput): Promise<EventRecord>;
  update(id: string, data: UpdateEventInput): Promise<EventRecord>;
  delete(id: string): Promise<void>;
  countActiveBookings(eventId: string): Promise<number>;
  addSeats(id: string, seats: number): Promise<EventRecord>;
}
