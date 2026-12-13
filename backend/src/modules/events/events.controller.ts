import type { Request, Response } from 'express';
import { toEventResponse } from './event.mapper';
import type { EventsService } from './events.service';
import type {
  CreateEventBody,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventBody,
} from './events.schemas';

/** HTTP adapter. Validation and business rules happen before this layer. */
export class EventsController {
  constructor(private readonly service: EventsService) {}

  list = async (
    req: Request<unknown, unknown, unknown, ListEventsQuery>,
    res: Response,
  ): Promise<void> => {
    const page = await this.service.listUpcoming({
      page: req.query.page,
      limit: req.query.limit,
    });

    res.status(200).json({ events: page.items.map(toEventResponse), meta: page.meta });
  };

  search = async (
    req: Request<unknown, unknown, unknown, SearchEventsQuery>,
    res: Response,
  ): Promise<void> => {
    const { q, category, from, to, minPrice, maxPrice, page, limit } = req.query;

    const result = await this.service.search(
      { q, category, from, to, minPrice, maxPrice },
      { page, limit },
    );

    res.status(200).json({ events: result.items.map(toEventResponse), meta: result.meta });
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const event = await this.service.getById(req.params.id);
    res.status(200).json({ event: toEventResponse(event) });
  };

  create = async (
    req: Request<unknown, unknown, CreateEventBody>,
    res: Response,
  ): Promise<void> => {
    const event = await this.service.create(req.body);
    res.status(201).json({ event: toEventResponse(event) });
  };

  update = async (
    req: Request<{ id: string }, unknown, UpdateEventBody>,
    res: Response,
  ): Promise<void> => {
    const event = await this.service.update(req.params.id, req.body);
    res.status(200).json({ event: toEventResponse(event) });
  };

  remove = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    await this.service.remove(req.params.id);
    res.status(204).send();
  };

  addSeats = async (
    req: Request<{ id: string }, unknown, { seats: number }>,
    res: Response,
  ): Promise<void> => {
    const event = await this.service.addSeats(req.params.id, req.body.seats);
    res.status(200).json({ event: toEventResponse(event) });
  };
}
