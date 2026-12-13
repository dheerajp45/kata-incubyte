import { config } from 'dotenv';

/**
 * Vitest runs this before any module is imported, so `src/config/env.ts` sees
 * the test database and test secrets. `override: true` means `.env.test` wins
 * over a developer's local `.env`.
 */
config({ path: '.env.test', override: true, quiet: true });
