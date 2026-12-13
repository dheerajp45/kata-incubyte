import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { env } from '../../config/env';
import { UnauthorizedError } from '../../common/errors/app-error';
import type { TokenIssuer } from './auth.types';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
}

/**
 * Signs and verifies access tokens.
 *
 * The role in the token is informational only: `authenticate` re-reads the user
 * from the database, so a demoted admin loses access immediately instead of
 * keeping elevated rights until the token expires.
 */
export class TokenService implements TokenIssuer {
  constructor(
    private readonly secret: string = env.JWT_SECRET,
    private readonly expiresIn: string = env.JWT_EXPIRES_IN,
  ) {}

  sign(payload: AccessTokenPayload): string {
    return jwt.sign(payload, this.secret, {
      algorithm: 'HS256',
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    });
  }

  verify(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret, { algorithms: ['HS256'] });

      if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
        throw new Error('Malformed token payload');
      }

      return { sub: decoded.sub, role: decoded.role as Role };
    } catch {
      // Never leak why a token failed (expired vs. tampered): both are 401.
      throw new UnauthorizedError('Invalid or expired token');
    }
  }
}
