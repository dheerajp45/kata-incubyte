import type { Role } from '@prisma/client';

/** A user shape that is safe to send over HTTP: never includes the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

/** Internal projection used by the service; includes the hash for verification. */
export interface UserRecord extends PublicUser {
  passwordHash: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthSession {
  user: PublicUser;
  token: string;
}

/** Anything that can mint an access token. Keeps the service testable without JWT. */
export interface TokenIssuer {
  sign(payload: { sub: string; role: Role }): string;
}

/** Persistence port. The service depends on this interface, not on Prisma. */
export interface AuthRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(data: { name: string; email: string; passwordHash: string }): Promise<UserRecord>;
}
