import { Role } from '@prisma/client';
import { AuthService } from '../../src/modules/auth/auth.service';
import type { AuthRepository, TokenIssuer, UserRecord } from '../../src/modules/auth/auth.types';
import { ConflictError, UnauthorizedError } from '../../src/common/errors/app-error';
import { verifyPassword } from '../../src/modules/auth/password';

/** Awaits a promise expected to reject and returns the thrown error, typed. */
async function captureError(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }
  throw new Error('Expected the operation to fail, but it resolved');
}

/** In-memory repository so service rules are tested without a database. */
class FakeAuthRepository implements AuthRepository {
  private readonly users: UserRecord[] = [];

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.email === email) ?? null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.id === id) ?? null;
  }

  async create(data: { name: string; email: string; passwordHash: string }): Promise<UserRecord> {
    const user: UserRecord = {
      id: `user-${this.users.length + 1}`,
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: Role.USER,
      createdAt: new Date(),
    };
    this.users.push(user);
    return user;
  }
}

describe('AuthService', () => {
  const tokens: TokenIssuer = { sign: () => 'signed-token' };
  let repository: FakeAuthRepository;
  let service: AuthService;

  beforeEach(() => {
    repository = new FakeAuthRepository();
    service = new AuthService(repository, tokens);
  });

  describe('register', () => {
    it('returns a public user and a token, and never exposes the hash', async () => {
      const session = await service.register({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'correct-horse',
      });

      expect(session.token).toBe('signed-token');
      expect(session.user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' });
      expect(session.user).not.toHaveProperty('passwordHash');
    });

    it('stores a bcrypt hash that verifies against the original password', async () => {
      await service.register({ name: 'Ada', email: 'ada@example.com', password: 'correct-horse' });

      const stored = await repository.findByEmail('ada@example.com');
      expect(stored?.passwordHash).not.toBe('correct-horse');
      await expect(verifyPassword('correct-horse', stored!.passwordHash)).resolves.toBe(true);
    });

    it('normalises the email to lowercase', async () => {
      await service.register({ name: 'Ada', email: '  Ada@Example.COM ', password: 'correct-horse' });

      await expect(repository.findByEmail('ada@example.com')).resolves.not.toBeNull();
    });

    it('rejects an email that is already registered, regardless of case', async () => {
      await service.register({ name: 'Ada', email: 'ada@example.com', password: 'correct-horse' });

      await expect(
        service.register({ name: 'Ada 2', email: 'ADA@example.com', password: 'another-password' }),
      ).rejects.toBeInstanceOf(ConflictError);
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      await service.register({ name: 'Ada', email: 'ada@example.com', password: 'correct-horse' });
    });

    it('returns the user and a token for valid credentials', async () => {
      const session = await service.login({ email: 'ADA@example.com', password: 'correct-horse' });

      expect(session.token).toBe('signed-token');
      expect(session.user.email).toBe('ada@example.com');
    });

    it('rejects a wrong password', async () => {
      await expect(
        service.login({ email: 'ada@example.com', password: 'wrong-password' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('gives the same error for an unknown email so accounts cannot be enumerated', async () => {
      const unknown = await captureError(
        service.login({ email: 'nobody@example.com', password: 'correct-horse' }),
      );
      const wrongPassword = await captureError(
        service.login({ email: 'ada@example.com', password: 'wrong-password' }),
      );

      expect(unknown).toBeInstanceOf(UnauthorizedError);
      expect(wrongPassword).toBeInstanceOf(UnauthorizedError);
      expect(unknown.message).toBe(wrongPassword.message);
      expect(unknown.message).toBe('Invalid email or password');
    });
  });

  describe('getUser', () => {
    it('returns the current user for a valid id', async () => {
      const { user } = await service.register({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'correct-horse',
      });

      await expect(service.getUser(user.id)).resolves.toMatchObject({ email: 'ada@example.com' });
    });

    it('rejects a token whose user no longer exists', async () => {
      await expect(service.getUser('deleted-user')).rejects.toBeInstanceOf(UnauthorizedError);
    });
  });
});
