import { parseEnv } from '../../src/config/env';

const validEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
  JWT_SECRET: 'a-secret-that-is-definitely-long-enough-1234',
};

describe('parseEnv', () => {
  it('applies safe defaults for optional values', () => {
    const env = parseEnv(validEnv);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.JWT_EXPIRES_IN).toBe('1h');
    expect(env.CORS_ORIGIN).toBe('http://localhost:5173');
  });

  it('rejects a missing database URL', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: '' })).toThrow(/DATABASE_URL/);
  });

  it('rejects a short JWT secret so tokens cannot be brute-forced', () => {
    expect(() => parseEnv({ ...validEnv, JWT_SECRET: 'too-short' })).toThrow(/JWT_SECRET/);
  });

  it('coerces PORT to a number and rejects values outside the valid range', () => {
    expect(parseEnv({ ...validEnv, PORT: '8080' }).PORT).toBe(8080);
    expect(() => parseEnv({ ...validEnv, PORT: '70000' })).toThrow(/PORT/);
  });

  it('leaves the auth rate-limit budget to the code unless it is configured', () => {
    expect(parseEnv(validEnv).AUTH_RATE_LIMIT_MAX).toBeUndefined();
    expect(parseEnv({ ...validEnv, AUTH_RATE_LIMIT_MAX: '50' }).AUTH_RATE_LIMIT_MAX).toBe(50);
    expect(parseEnv({ ...validEnv, AUTH_RATE_LIMIT_WINDOW_MS: '60000' }).AUTH_RATE_LIMIT_WINDOW_MS).toBe(
      60_000,
    );
    expect(() => parseEnv({ ...validEnv, AUTH_RATE_LIMIT_MAX: '-1' })).toThrow(
      /AUTH_RATE_LIMIT_MAX/,
    );
  });
});
