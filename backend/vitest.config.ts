import { defineConfig } from 'vitest/config';

/**
 * Backend test configuration.
 *
 * Tests run against a real PostgreSQL database (never an in-memory stub) so the
 * Prisma queries, constraints and transactions are exercised for real.
 * `fileParallelism: false` keeps database resets deterministic.
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', 'src/types/**'],
    },
  },
});
