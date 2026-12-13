import { PrismaBookingsRepository } from './bookings.repository';
import { BookingsService } from './bookings.service';

/** Composition root for the bookings module. */
export const bookingsService = new BookingsService(new PrismaBookingsRepository());
