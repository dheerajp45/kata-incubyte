import type { Event, EventCategory } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';

/** Returns an ISO date `days` from now (negative for the past). */
export function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export interface EventOverrides {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  eventDate?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
}

/**
 * Inserts an event straight through Prisma. Used for states the API refuses to
 * create (past dates) and for ids in later tests.
 */
export function createEvent(overrides: EventOverrides = {}): Promise<Event> {
  return prisma.event.create({
    data: {
      eventCode: overrides.eventCode ?? 'BASE-CODE',
      name: overrides.name ?? 'Base Event',
      venue: overrides.venue ?? 'Base Venue',
      category: overrides.category ?? 'CONCERT',
      eventDate: overrides.eventDate ?? daysFromNow(14),
      ticketPrice: overrides.ticketPrice ?? 50,
      seatsAvailable: overrides.seatsAvailable ?? 100,
    },
  });
}

/** A valid API payload; override individual fields per test. */
export function eventPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    eventCode: 'GALA-2026',
    name: 'Winter Gala',
    venue: 'Grand Hall',
    category: 'CONCERT',
    eventDate: daysFromNow(30).toISOString(),
    ticketPrice: 99.5,
    seatsAvailable: 100,
    ...overrides,
  };
}
