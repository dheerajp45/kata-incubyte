import type { EventRecord } from '@/types/api';

/** Five or fewer seats is where urgency messaging starts. */
export const LOW_STOCK_THRESHOLD = 5;

export type Availability = 'AVAILABLE' | 'LOW' | 'SOLD_OUT' | 'STARTED';

export function isEventStarted(
  event: Pick<EventRecord, 'eventDate'>,
  now: Date = new Date(),
): boolean {
  const startsAt = new Date(event.eventDate).getTime();
  return Number.isFinite(startsAt) && startsAt <= now.getTime();
}

/**
 * Order matters: a sold-out event that has already started is reported as
 * started, because that is the honest reason booking is closed.
 */
export function eventAvailability(
  event: Pick<EventRecord, 'eventDate' | 'seatsAvailable'>,
  now: Date = new Date(),
): Availability {
  if (isEventStarted(event, now)) return 'STARTED';
  if (event.seatsAvailable <= 0) return 'SOLD_OUT';
  if (event.seatsAvailable <= LOW_STOCK_THRESHOLD) return 'LOW';
  return 'AVAILABLE';
}

export function availabilityLabel(availability: Availability, seats: number): string {
  switch (availability) {
    case 'STARTED':
      return 'Started';
    case 'SOLD_OUT':
      return 'Sold out';
    case 'LOW':
      return `Only ${seats} left`;
    default:
      return 'Available';
  }
}

/** `null` means booking is open; otherwise this is the reason to show. */
export function bookingBlockedReason(
  event: Pick<EventRecord, 'eventDate' | 'seatsAvailable'>,
  now: Date = new Date(),
): string | null {
  const availability = eventAvailability(event, now);

  if (availability === 'STARTED') return 'Booking closed - this event has already started';
  if (availability === 'SOLD_OUT') return 'This event is sold out';
  return null;
}
