import { PrismaClient } from '@prisma/client';

/**
 * Prisma keeps a connection pool per client instance. In development the module
 * is re-evaluated on every hot reload, so we cache the client on `globalThis`
 * to avoid leaking connections. In tests each run gets a fresh instance.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
