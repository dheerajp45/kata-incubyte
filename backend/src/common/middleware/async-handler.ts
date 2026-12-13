import type { NextFunction, Request, RequestHandler, Response } from 'express';

type AsyncRouteHandler<Req> = (
  req: Req,
  res: Response,
  next: NextFunction,
) => Promise<unknown> | unknown;

/**
 * Express 4 does not catch rejected promises on its own: an `await` that throws
 * would leave the request hanging. Wrapping handlers here means every async
 * failure reaches the error middleware.
 *
 * The request type is a free parameter so a controller can name the shape its
 * validation middleware produced (parsed body, coerced query values). The cast
 * is safe because `validate` replaces that part of the request before the
 * handler runs; `Request`'s own `query`/`body` types stay deliberately loose.
 */
export function asyncHandler<Req = Request>(handler: AsyncRouteHandler<Req>): RequestHandler {
  return (req, res, next) => {
    void Promise.resolve(handler(req as unknown as Req, res, next)).catch(next);
  };
}
