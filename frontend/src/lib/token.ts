const STORAGE_KEY = 'tessera.token';

/**
 * The token is kept in localStorage so a refresh keeps the session.
 *
 * This module exists so storage is an injectable dependency: tests use an
 * in-memory store instead of touching the real browser storage.
 */
export interface TokenStore {
  get(): string | null;
  set(token: string): void;
  clear(): void;
}

export const tokenStore: TokenStore = {
  get: () => localStorage.getItem(STORAGE_KEY),
  set: (token) => localStorage.setItem(STORAGE_KEY, token),
  clear: () => localStorage.removeItem(STORAGE_KEY),
};
