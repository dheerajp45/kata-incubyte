import type { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors/app-error';
import { toBookingResponse } from './booking.mapper';
import type { BookingsService } from './bookings.service';
import type { BookTicketsBody, MyBookingsQuery } from './bookings.schemas';

/** HTTP adapter for bookings. Rules and statuses are decided by the service. */
export class BookingsController {
  constructor(private readonly service: BookingsService) {}

  book = async (
    req: Request<{ id: string }, unknown, BookTicketsBody>,
    res: Response,
  ): Promise<void> => {
    const user = requireUser(req);
    const booking = await this.service.book(user.id, req.params.id, req.body.tickets);
    res.status(201).json({ booking: toBookingResponse(booking) });
  };

  listMine = async (
    req: Request<unknown, unknown, unknown, MyBookingsQuery>,
    res: Response,
  ): Promise<void> => {
    const user = requireUser(req);
    const page = await this.service.listMine(user.id, {
      page: req.query.page,
      limit: req.query.limit,
    });

    res.status(200).json({
      bookings: page.items.map(toBookingResponse),
      meta: page.meta,
    });
  };

  cancel = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const user = requireUser(req);
    const booking = await this.service.cancel(user.id, req.params.id);
    res.status(200).json({ booking: toBookingResponse(booking) });
  };
}

function requireUser(req: { user?: Request['user'] }): NonNullable<Request['user']> {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  return req.user;
}
