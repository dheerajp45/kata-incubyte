import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../../common/errors/app-error';
import type { AuthService } from './auth.service';
import type { TokenService } from './tokens';

/**
 * Authenticates a request from its `Authorization: Bearer <jwt>` header.
 *
 * The token proves *who* is calling; the database remains the source of truth
 * for the user's current role, so permission changes take effect immediately.
 */
export function createAuthenticate(tokens: TokenService, service: AuthService): RequestHandler {
  return async (req, _res, next) => {
    try {
      const header = req.headers.authorization;

      if (!header?.startsWith('Bearer ')) {
        throw new UnauthorizedError('Authentication required');
      }

      const token = header.slice('Bearer '.length).trim();
      if (!token) {
        throw new UnauthorizedError('Authentication required');
      }

      const payload = tokens.verify(token);
      req.user = await service.getUser(payload.sub);
      next();
    } catch (error) {
      next(error);
    }
  };
}
