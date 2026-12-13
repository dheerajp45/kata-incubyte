import { Router } from 'express';
import { asyncHandler } from '../../common/middleware/async-handler';
import { validate } from '../../common/middleware/validate';
import { AuthController } from './auth.controller';
import { createAuthenticate } from './authenticate';
import { loginSchema, registerSchema } from './auth.schemas';
import type { AuthService } from './auth.service';
import type { TokenService } from './tokens';

/**
 * Router factory: dependencies arrive as arguments, which makes the route
 * module explicit about what it needs and trivial to test.
 */
export function createAuthRouter(service: AuthService, tokens: TokenService): Router {
  const router = Router();
  const controller = new AuthController(service);
  const authenticate = createAuthenticate(tokens, service);

  router.post('/register', validate(registerSchema), asyncHandler(controller.register));
  router.post('/login', validate(loginSchema), asyncHandler(controller.login));
  router.get('/me', asyncHandler(authenticate), asyncHandler(controller.me));

  return router;
}
