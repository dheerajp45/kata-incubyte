import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/middleware/async-handler';
import { validate } from '../../common/middleware/validate';
import { requireRole } from '../auth/require-role';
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
 * Routes for the events module.
 *
 * Every endpoint requires a signed-in user (the brief groups events under
 * "Protected"); mutations additionally require the ADMIN role.
 *
 * `/search` is registered before `/:id`, otherwise Express would treat the
 * literal "search" as an id.
 */
export function createEventsRouter(service: EventsService, authenticate: RequestHandler): Router {
  const router = Router();
  const controller = new EventsController(service);

  router.use(authenticate);

  router.post(
    '/',
    requireRole('ADMIN'),
    validate(createEventSchema),
    asyncHandler(controller.create),
  );

  router.get('/search', validate(searchEventsSchema, 'query'), asyncHandler(controller.search));
  router.get('/', validate(listEventsSchema, 'query'), asyncHandler(controller.list));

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
