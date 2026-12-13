import { compare, hash } from 'bcryptjs';

/**
 * Cost factor. 10 is the usual baseline: ~60 ms per hash on modern hardware,
 * slow enough to make offline guessing expensive, fast enough for logins.
 */
export const BCRYPT_ROUNDS = 10;

/** bcrypt truncates input at 72 bytes; the schema rejects longer passwords. */
export function hashPassword(plain: string): Promise<string> {
  return hash(plain, BCRYPT_ROUNDS);
}

export function verifyPassword(plain: string, passwordHash: string): Promise<boolean> {
  return compare(plain, passwordHash);
}
