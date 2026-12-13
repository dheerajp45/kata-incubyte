/**
 * Creates or promotes an administrator.
 *
 * Usage:
 *   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=change-me npm run seed:admin
 *
 * Idempotent: running it twice is safe. Without `ADMIN_PASSWORD` in production
 * it refuses to run rather than creating an account with a known password.
 */
import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/modules/auth/password';

const DEFAULT_EMAIL = 'admin@example.com';
const DEFAULT_PASSWORD = 'admin-password';

async function main(): Promise<void> {
  const email = (process.env.ADMIN_EMAIL ?? DEFAULT_EMAIL).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME ?? 'Administrator';

  if (process.env.NODE_ENV === 'production' && !password) {
    throw new Error('ADMIN_PASSWORD must be set when seeding an admin in production');
  }

  const passwordHash = await hashPassword(password ?? DEFAULT_PASSWORD);

  const user = await prisma.user.upsert({
    where: { email },
    update: { role: 'ADMIN' },
    create: { name, email, passwordHash, role: 'ADMIN' },
  });

  console.log(`Admin ready: ${user.email}`);

  if (!password) {
    console.warn(
      `WARNING: using the default password "${DEFAULT_PASSWORD}". Change it before deploying.`,
    );
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
