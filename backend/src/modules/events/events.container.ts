import { PrismaEventsRepository } from './events.repository';
import { EventsService } from './events.service';

/** Composition root for the events module. */
export const eventsService = new EventsService(new PrismaEventsRepository());
