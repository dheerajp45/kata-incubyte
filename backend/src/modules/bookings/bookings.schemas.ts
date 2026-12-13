import { z } from 'zod';

const ticketsSchema = z.coerce
  .number({ message: 'Tickets must be a number' })
  .int('Tickets must be a whole number')
  .min(1, 'Book at least 1 ticket')
  .max(100_000, 'Too many tickets');

/** `POST /api/events/:id/book` */
export const bookTicketsSchema = z.object({ tickets: ticketsSchema });

/** `POST /api/events/:id/add-seats` */
export const addSeatsSchema = z.object({
  seats: z.coerce
    .number({ message: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'Add at least 1 seat')
    .max(100_000, 'Too many seats'),
});

/** `GET /api/bookings/me` */
export const myBookingsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const bookingIdSchema = z.object({
  id: z.uuid('Booking id must be a valid UUID'),
});

export type BookTicketsBody = z.infer<typeof bookTicketsSchema>;
export type AddSeatsBody = z.infer<typeof addSeatsSchema>;
export type MyBookingsQuery = z.infer<typeof myBookingsSchema>;
