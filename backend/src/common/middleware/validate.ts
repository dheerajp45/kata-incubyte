import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { BadRequestError } from '../errors/app-error';

type RequestPart = 'body' | 'query' | 'params';

/**
 * Parses and replaces one part of the request with the validated output.
 *
 * Using `defineProperty` instead of assignment matters: Express defines
 * `req.query` and `req.params` as getters, so a plain assignment throws in
 * strict mode.
 */
export function validate<T>(schema: ZodType<T>, part: RequestPart = 'body'): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[part]);

    if (!result.success) {
      next(result.error);
      return;
    }

    Object.defineProperty(req, part, {
      value: result.data,
      writable: true,
      configurable: true,
      enumerable: true,
    });
    next();
  };
}

/** Guards against a request body that arrived as something other than JSON. */
export function requireJsonBody(): RequestHandler {
  return (req, _res, next) => {
    if (req.body === undefined) {
      next(new BadRequestError('Request body must be valid JSON'));
      return;
    }
    next();
  };
}
