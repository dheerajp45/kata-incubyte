import { z } from 'zod';

/**
 * Emails are trimmed and lowercased *before* validation, so `' Ada@X.com '`
 * is stored in exactly one canonical form and duplicate checks are reliable.
 */
const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .transform((value) => value.toLowerCase())
  .pipe(z.email());

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be at most 80 characters'),
  email: emailSchema,
  // 72 bytes is bcrypt's hard limit; anything longer would silently truncate.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export type RegisterBody = z.infer<typeof registerSchema>;
export type LoginBody = z.infer<typeof loginSchema>;
