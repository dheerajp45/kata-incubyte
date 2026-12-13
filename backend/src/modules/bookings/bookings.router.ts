import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/middleware/async-handler';
import { validate } from '../../common/middleware/validate';
import { BookingsController } from './bookings.controller';
import { bookingIdSchema, myBookingsSchema } from './bookings.schemas';
import type { BookingsService } from './bookings.service';

/**
 * Booking routes that are not scoped to an event.
 * `/api/events/:id/book` lives in the events router because it is addressed by
 * event id; both routers share the same controller.
 */
export function createBookingsRouter(
  service: BookingsService,
  authenticate: RequestHandler,
): Router {
  const router = Router();
  const controller = new BookingsController(service);

  router.use(authenticate);

  router.get('/me', validate(myBookingsSchema, 'query'), asyncHandler(controller.listMine));
  router.post(
    '/:id/cancel',
    validate(bookingIdSchema, 'params'),
    asyncHandler(controller.cancel),
  );

  return router;
}
