import type { RequestHandler } from 'express';
import type { Role } from '@prisma/client';
import { ForbiddenError, UnauthorizedError } from '../../common/errors/app-error';

/**
 * Authorisation guard. Always used *after* `authenticate`.
 *
 * Distinguishing 401 from 403 matters: "you are not signed in" and "you are
 * signed in but not allowed" are different problems for the client.
 */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError(`This action requires one of: ${roles.join(', ')}`));
      return;
    }

    next();
  };
}
