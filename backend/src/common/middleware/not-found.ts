import type { RequestHandler } from 'express';
import { NotFoundError } from '../errors/app-error';

/**
 * Terminal middleware for unmatched routes. Converting this into a domain
 * error keeps the 404 response identical in shape to every other error.
 */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
};
