import { createAuthenticate } from './authenticate';
import { PrismaAuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { TokenService } from './tokens';

/**
 * Composition root for the auth module.
 *
 * Concrete implementations are chosen here and nowhere else, so swapping
 * Prisma or the token library is a one-file change.
 */
export const authTokens = new TokenService();
export const authService = new AuthService(new PrismaAuthRepository(), authTokens);

/** Shared authentication middleware for every protected module. */
export const authenticate = createAuthenticate(authTokens, authService);
