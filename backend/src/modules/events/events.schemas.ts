import { z } from 'zod';

/**
 * API contracts. Structural validation lives here; rules that depend on state
 * or time (unique codes, future dates, active bookings) live in the service.
 */
export const EVENT_CATEGORIES = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'OTHER',
] as const;

const categorySchema = z.enum(EVENT_CATEGORIES);

const eventCodeSchema = z
  .string()
  .trim()
  .min(3, 'Event code must be at least 3 characters')
  .max(30, 'Event code must be at most 30 characters')
  .transform((value) => value.toUpperCase())
  .pipe(
    z
      .string()
      .regex(
        /^[A-Z0-9][A-Z0-9-]*$/,
        'Event code may contain only letters, numbers and hyphens',
      ),
  );

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(120, 'Name must be at most 120 characters');

const venueSchema = z
  .string()
  .trim()
  .min(1, 'Venue is required')
  .max(160, 'Venue must be at most 160 characters');

export const createEventSchema = z.object({
  eventCode: eventCodeSchema,
  name: nameSchema,
  venue: venueSchema,
  category: categorySchema,
  eventDate: z.coerce.date({ message: 'Event date must be a valid date' }),
  ticketPrice: z.coerce
    .number({ message: 'Ticket price must be a number' })
    .min(0, 'Ticket price cannot be negative')
    .max(1_000_000, 'Ticket price is too large'),
  seatsAvailable: z.coerce
    .number({ message: 'Seats available must be a number' })
    .int('Seats available must be a whole number')
    .min(1, 'There must be at least 1 seat available')
    .max(100_000, 'Too many seats'),
});

/**
 * Updates are partial. Seats may be set to 0 here (an event can be sold out),
 * unlike creation where an event needs at least one seat.
 */
export const updateEventSchema = z
  .object({
    eventCode: eventCodeSchema.optional(),
    name: nameSchema.optional(),
    venue: venueSchema.optional(),
    category: categorySchema.optional(),
    eventDate: z.coerce.date({ message: 'Event date must be a valid date' }).optional(),
    ticketPrice: z.coerce
      .number({ message: 'Ticket price must be a number' })
      .min(0, 'Ticket price cannot be negative')
      .max(1_000_000, 'Ticket price is too large')
      .optional(),
    seatsAvailable: z.coerce
      .number({ message: 'Seats available must be a number' })
      .int('Seats available must be a whole number')
      .min(0, 'Seats available cannot be negative')
      .max(100_000, 'Too many seats')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
};

export const listEventsSchema = z.object(paginationShape);

export const searchEventsSchema = z
  .object({
    q: z.string().trim().min(1, 'Search text cannot be empty').max(120).optional(),
    category: categorySchema.optional(),
    from: z.coerce.date({ message: '`from` must be a valid date' }).optional(),
    to: z.coerce.date({ message: '`to` must be a valid date' }).optional(),
    minPrice: z.coerce.number().min(0, '`minPrice` cannot be negative').optional(),
    maxPrice: z.coerce.number().min(0, '`maxPrice` cannot be negative').optional(),
    ...paginationShape,
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: '`from` must be before or equal to `to`',
    path: ['from'],
  })
  .refine(
    (query) =>
      query.minPrice === undefined ||
      query.maxPrice === undefined ||
      query.minPrice <= query.maxPrice,
    { message: '`minPrice` must be less than or equal to `maxPrice`', path: ['minPrice'] },
  );

export const eventIdSchema = z.object({
  id: z.uuid('Event id must be a valid UUID'),
});

export type CreateEventBody = z.infer<typeof createEventSchema>;
export type UpdateEventBody = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsSchema>;
