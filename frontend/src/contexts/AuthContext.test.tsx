import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import type { ApiClient } from '@/lib/api';
import type { TokenStore } from '@/lib/token';
import type { User } from '@/types/api';

const USER: User = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  role: 'USER',
  createdAt: '2026-12-13T09:00:00.000Z',
};

function memoryStore(initial: string | null = null): TokenStore & { value: string | null } {
  return {
    value: initial,
    get() {
      return this.value;
    },
    set(token: string) {
      this.value = token;
    },
    clear() {
      this.value = null;
    },
  };
}

function fakeClient() {
  return {
    setToken: vi.fn(),
    setUnauthorizedHandler: vi.fn(),
    get: vi.fn(),
    post: vi.fn(),
  } as unknown as ApiClient & {
    setToken: ReturnType<typeof vi.fn>;
    setUnauthorizedHandler: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
  };
}

function Probe() {
  const { status, user, login, logout } = useAuth();

  return (
    <div>
      <span data-testid="status">{status}</span>
      {user && <span data-testid="email">{user.email}</span>}
      <button
        onClick={() => {
          void login('ada@example.com', 'correct-horse');
        }}
      >
        Log in
      </button>
      <button onClick={logout}>Log out</button>
    </div>
  );
}

describe('AuthProvider', () => {
  it('is anonymous when there is no stored token', () => {
    const client = fakeClient();

    render(
      <AuthProvider client={client} store={memoryStore()}>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
    expect(client.get).not.toHaveBeenCalled();
  });

  it('restores a session from a stored token', async () => {
    const client = fakeClient();
    client.get.mockResolvedValue({ user: USER });
    const store = memoryStore('stored-token');

    render(
      <AuthProvider client={client} store={store}>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(client.setToken).toHaveBeenCalledWith('stored-token');
    expect(client.get).toHaveBeenCalledWith('/auth/me');
    expect(screen.getByTestId('email')).toHaveTextContent(USER.email);
  });

  it('clears a stored token that the API rejects', async () => {
    const client = fakeClient();
    client.get.mockRejectedValue(new Error('invalid'));
    const store = memoryStore('stale-token');

    render(
      <AuthProvider client={client} store={store}>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'));
    expect(store.value).toBeNull();
  });

  it('persists the session after a successful login', async () => {
    const client = fakeClient();
    client.post.mockResolvedValue({ user: USER, token: 'fresh-token' });
    const store = memoryStore();
    const user = userEvent.setup();

    render(
      <AuthProvider client={client} store={store}>
        <Probe />
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(client.post).toHaveBeenCalledWith('/auth/login', {
      email: 'ada@example.com',
      password: 'correct-horse',
    });
    expect(store.value).toBe('fresh-token');
    expect(client.setToken).toHaveBeenCalledWith('fresh-token');
  });

  it('clears the token and the user on logout', async () => {
    const client = fakeClient();
    client.post.mockResolvedValue({ user: USER, token: 'fresh-token' });
    const store = memoryStore();
    const user = userEvent.setup();

    render(
      <AuthProvider client={client} store={store}>
        <Probe />
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
    expect(store.value).toBeNull();
    expect(client.setToken).toHaveBeenLastCalledWith(null);
  });
});
