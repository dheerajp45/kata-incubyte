import { prisma } from '../../lib/prisma';

export type DatabaseStatus = 'up' | 'down';

/**
 * Health must touch the database: a process that is alive but cannot reach
 * Postgres is not healthy, and a liveness probe that only checks the event
 * loop hides that.
 */
export async function checkDatabase(): Promise<DatabaseStatus> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return 'up';
  } catch {
    return 'down';
  }
}
