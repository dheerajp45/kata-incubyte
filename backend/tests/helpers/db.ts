import { prisma } from '../../src/lib/prisma';

/**
 * Wipes every table between integration tests.
 *
 * TRUNCATE ... CASCADE is much faster than deleting row by row and, unlike a
 * transaction rollback, also resets sequences and cannot mask committed state.
 */
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
  );
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
