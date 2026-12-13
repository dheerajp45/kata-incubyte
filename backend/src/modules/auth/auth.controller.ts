import type { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors/app-error';
import type { AuthService } from './auth.service';
import type { LoginBody, RegisterBody } from './auth.schemas';

/**
 * HTTP adapter: translate request → service call → response.
 * No business rules live here; that keeps them reusable and testable.
 */
export class AuthController {
  constructor(private readonly service: AuthService) {}

  register = async (req: Request<unknown, unknown, RegisterBody>, res: Response): Promise<void> => {
    const session = await this.service.register(req.body);
    res.status(201).json(session);
  };

  login = async (req: Request<unknown, unknown, LoginBody>, res: Response): Promise<void> => {
    const session = await this.service.login(req.body);
    res.status(200).json(session);
  };

  me = async (req: Request, res: Response): Promise<void> => {
    // `authenticate` guarantees this; the check keeps the type honest.
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    res.status(200).json({ user: req.user });
  };
}
