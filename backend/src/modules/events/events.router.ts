import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/middleware/async-handler';
import { validate } from '../../common/middleware/validate';
import { requireRole } from '../auth/require-role';
import { BookingsController } from '../bookings/bookings.controller';
import { addSeatsSchema, bookTicketsSchema } from '../bookings/bookings.schemas';
import type { BookingsService } from '../bookings/bookings.service';
import { EventsController } from './events.controller';
import {
  createEventSchema,
  eventIdSchema,
  listEventsSchema,
  searchEventsSchema,
  updateEventSchema,
} from './events.schemas';
import type { EventsService } from './events.service';

/**
 * Routes for events and the event-scoped booking actions.
 *
 * Every endpoint requires a signed-in user (the brief groups events under
 * "Protected"); mutations require the ADMIN role, except booking a ticket,
 * which any user may do for themselves.
 *
 * `/search` is registered before `/:id`, otherwise Express would treat the
 * literal "search" as an id.
 */
export function createEventsRouter(
  service: EventsService,
  bookings: BookingsService,
  authenticate: RequestHandler,
): Router {
  const router = Router();
  const controller = new EventsController(service);
  const bookingsController = new BookingsController(bookings);

  router.use(authenticate);

  router.post(
    '/',
    requireRole('ADMIN'),
    validate(createEventSchema),
    asyncHandler(controller.create),
  );

  router.get('/search', validate(searchEventsSchema, 'query'), asyncHandler(controller.search));
  router.get('/', validate(listEventsSchema, 'query'), asyncHandler(controller.list));

  router.post(
    '/:id/book',
    validate(eventIdSchema, 'params'),
    validate(bookTicketsSchema),
    asyncHandler(bookingsController.book),
  );

  router.post(
    '/:id/add-seats',
    requireRole('ADMIN'),
    validate(eventIdSchema, 'params'),
    validate(addSeatsSchema),
    asyncHandler(controller.addSeats),
  );

  router.get('/:id', validate(eventIdSchema, 'params'), asyncHandler(controller.getById));

  router.put(
    '/:id',
    requireRole('ADMIN'),
    validate(eventIdSchema, 'params'),
    validate(updateEventSchema),
    asyncHandler(controller.update),
  );

  router.delete(
    '/:id',
    requireRole('ADMIN'),
    validate(eventIdSchema, 'params'),
    asyncHandler(controller.remove),
  );

  return router;
}
