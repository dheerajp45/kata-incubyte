import { Router } from 'express';
import { asyncHandler } from '../../common/middleware/async-handler';
import { validate } from '../../common/middleware/validate';
import { AuthController } from './auth.controller';
import { createAuthenticate } from './authenticate';
import { createAuthLimiters, type AuthLimiters } from './auth.rate-limit';
import { loginSchema, registerSchema } from './auth.schemas';
import type { AuthService } from './auth.service';
import type { TokenService } from './tokens';

/**
 * Router factory: dependencies arrive as arguments, which makes the route
 * module explicit about what it needs and trivial to test.
 *
 * The rate limiters run before validation, so a flood is stopped before it
 * costs a Zod parse, and each door keeps its own budget.
 */
export function createAuthRouter(
  service: AuthService,
  tokens: TokenService,
  limiters: AuthLimiters = createAuthLimiters(),
): Router {
  const router = Router();
  const controller = new AuthController(service);
  const authenticate = createAuthenticate(tokens, service);

  router.post('/register', limiters.register, validate(registerSchema), asyncHandler(controller.register));
  router.post('/login', limiters.login, validate(loginSchema), asyncHandler(controller.login));
  router.get('/me', asyncHandler(authenticate), asyncHandler(controller.me));

  return router;
}
