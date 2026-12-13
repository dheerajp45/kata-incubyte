import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError } from '../../common/errors/app-error';
import { prisma } from '../../lib/prisma';
import type { AuthRepository, UserRecord } from './auth.types';

/**
 * Prisma adapter for the auth persistence port.
 *
 * Database-specific errors are translated here, so the service layer never has
 * to import Prisma error classes to know that an email was taken.
 */
export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { id } });
  }

  async create(data: { name: string; email: string; passwordHash: string }): Promise<UserRecord> {
    try {
      return await this.db.user.create({ data });
    } catch (error) {
      // Handles the race the service pre-check cannot: two simultaneous
      // registrations for the same email both pass `findByEmail`.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('An account with this email already exists');
      }
      throw error;
    }
  }
}
