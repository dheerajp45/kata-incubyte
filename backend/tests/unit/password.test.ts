import { hashPassword, verifyPassword } from '../../src/modules/auth/password';

describe('password hashing', () => {
  it('never stores the plaintext password', async () => {
    const hash = await hashPassword('correct-horse-battery');

    expect(hash).not.toBe('correct-horse-battery');
    // bcrypt hashes are prefixed with their version and cost factor.
    expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);
  });

  it('accepts the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct-horse-battery');

    await expect(verifyPassword('correct-horse-battery', hash)).resolves.toBe(true);
    await expect(verifyPassword('correct-horse-batterY', hash)).resolves.toBe(false);
  });

  it('produces a different hash every time (random salt)', async () => {
    const [first, second] = await Promise.all([hashPassword('same-password'), hashPassword('same-password')]);

    expect(first).not.toBe(second);
  });
});
