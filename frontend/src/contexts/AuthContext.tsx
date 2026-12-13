import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ApiClient } from '@/lib/api';
import { api } from '@/lib/api';
import type { TokenStore } from '@/lib/token';
import { tokenStore as defaultTokenStore } from '@/lib/token';
import type { Session, User } from '@/types/api';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
  /** Injectable for tests; the app uses the shared client. */
  client?: ApiClient;
  store?: TokenStore;
}

/**
 * Owns the session: restores it from storage on boot, keeps the API client's
 * bearer token in sync, and clears everything when the API reports a 401.
 */
export function AuthProvider({
  children,
  client = api,
  store = defaultTokenStore,
}: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  // Reading storage in the initialiser avoids a synchronous setState inside an
  // effect when there is nothing to restore.
  const [status, setStatus] = useState<AuthStatus>(() =>
    store.get() ? 'loading' : 'anonymous',
  );

  const clearSession = useCallback(() => {
    store.clear();
    client.setToken(null);
    setUser(null);
    setStatus('anonymous');
  }, [client, store]);

  useEffect(() => {
    client.setUnauthorizedHandler(clearSession);
    return () => client.setUnauthorizedHandler(null);
  }, [client, clearSession]);

  useEffect(() => {
    const token = store.get();
    if (!token) {
      return;
    }

    client.setToken(token);
    let active = true;

    client
      .get<{ user: User }>('/auth/me')
      .then(({ user: restored }) => {
        if (!active) return;
        setUser(restored);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!active) return;
        clearSession();
      });

    return () => {
      active = false;
    };
  }, [client, store, clearSession]);

  const applySession = useCallback(
    (session: Session) => {
      store.set(session.token);
      client.setToken(session.token);
      setUser(session.user);
      setStatus('authenticated');
    },
    [client, store],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await client.post<Session>('/auth/login', { email, password });
      applySession(session);
    },
    [applySession, client],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const session = await client.post<Session>('/auth/register', { name, email, password });
      applySession(session);
    },
    [applySession, client],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, logout: clearSession }),
    [user, status, login, register, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// The provider and its hook intentionally share a module; splitting them just
// to satisfy fast-refresh would scatter one concept across two files.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
