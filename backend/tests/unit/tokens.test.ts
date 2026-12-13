import { TokenService } from '../../src/modules/auth/tokens';
import { UnauthorizedError } from '../../src/common/errors/app-error';

const secret = 'unit-test-secret-unit-test-secret-1234';

describe('TokenService', () => {
  it('signs a token that verifies back to the same subject and role', () => {
    const tokens = new TokenService(secret, '1h');

    const token = tokens.sign({ sub: 'user-1', role: 'USER' });

    expect(typeof token).toBe('string');
    expect(tokens.verify(token)).toMatchObject({ sub: 'user-1', role: 'USER' });
  });

  it('rejects a tampered token', () => {
    const tokens = new TokenService(secret, '1h');
    const token = tokens.sign({ sub: 'user-1', role: 'USER' });
    const [header, payload, signature] = token.split('.');
    const forged = `${header}.${payload}.${signature?.slice(0, -1)}x`;

    expect(() => tokens.verify(forged)).toThrow(UnauthorizedError);
  });

  it('rejects a token signed with a different secret', () => {
    const attacker = new TokenService(`${secret}-different`, '1h');
    const token = attacker.sign({ sub: 'user-1', role: 'ADMIN' });

    expect(() => new TokenService(secret, '1h').verify(token)).toThrow(UnauthorizedError);
  });

  it('rejects an expired token', () => {
    const tokens = new TokenService(secret, '-1s');
    const token = tokens.sign({ sub: 'user-1', role: 'USER' });

    expect(() => tokens.verify(token)).toThrow(UnauthorizedError);
  });
});
