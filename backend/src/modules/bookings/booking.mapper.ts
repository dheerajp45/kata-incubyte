import type { BookingWithEvent } from './booking.types';

export interface BookingResponse {
  id: string;
  tickets: number;
  totalPrice: number;
  status: string;
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    eventDate: string;
    ticketPrice: number;
  };
}

/**
 * Presentation mapper. The money snapshot is returned as stored, never
 * recomputed from the event, so a later price edit cannot rewrite history.
 */
export function toBookingResponse(booking: BookingWithEvent): BookingResponse {
  return {
    id: booking.id,
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    event: {
      id: booking.event.id,
      eventCode: booking.event.eventCode,
      name: booking.event.name,
      venue: booking.event.venue,
      eventDate: booking.event.eventDate.toISOString(),
      ticketPrice: booking.event.ticketPrice,
    },
  };
}
