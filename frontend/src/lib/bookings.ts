import type { Booking } from '@/types/api';

/**
 * Cancellation is allowed only while the booking is live and the doors are
 * still shut. The API enforces the same rule; this keeps the button honest.
 */
export function canCancelBooking(booking: Booking, now: Date = new Date()): boolean {
  if (booking.status !== 'CONFIRMED') return false;

  const startsAt = new Date(booking.event.eventDate).getTime();
  return Number.isFinite(startsAt) && startsAt > now.getTime();
}
