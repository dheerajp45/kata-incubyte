import type { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      /** Populated by the `authenticate` middleware after a valid token. */
      user?: {
        id: string;
        name: string;
        email: string;
        role: Role;
        createdAt: Date;
      };
    }
  }
}

export {};
