import { ConflictError, UnauthorizedError } from '../../common/errors/app-error';
import { hashPassword, verifyPassword } from './password';
import type {
  AuthRepository,
  AuthSession,
  LoginInput,
  PublicUser,
  RegisterInput,
  TokenIssuer,
  UserRecord,
} from './auth.types';

/** One message for every credential failure — never reveal which part was wrong. */
const INVALID_CREDENTIALS = 'Invalid email or password';

/**
 * Authentication rules live here, independent of HTTP and Prisma.
 *
 * Dependencies are injected so the rules can be tested with an in-memory
 * repository and a stub token issuer (see `tests/unit/auth-service.test.ts`).
 */
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly tokens: TokenIssuer,
  ) {}

  async register(input: RegisterInput): Promise<AuthSession> {
    const email = normaliseEmail(input.email);

    const existing = await this.repository.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.repository.create({
      name: input.name.trim(),
      email,
      passwordHash,
    });

    return this.createSession(user);
  }

  async login(input: LoginInput): Promise<AuthSession> {
    const user = await this.repository.findByEmail(normaliseEmail(input.email));

    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }

    return this.createSession(user);
  }

  /** Used by the auth middleware to attach a fresh user to each request. */
  async getUser(userId: string): Promise<PublicUser> {
    const user = await this.repository.findById(userId);
    if (!user) {
      throw new UnauthorizedError('Account no longer exists');
    }
    return toPublicUser(user);
  }

  private createSession(user: UserRecord): AuthSession {
    return {
      user: toPublicUser(user),
      token: this.tokens.sign({ sub: user.id, role: user.role }),
    };
  }
}

function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Strips the hash — the only place a `PublicUser` is constructed. */
export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}
