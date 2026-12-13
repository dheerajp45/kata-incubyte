import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const auth = vi.hoisted(() => ({ status: 'anonymous' as 'loading' | 'authenticated' | 'anonymous' }));
const api = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, api };
});

vi.mock('@/contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useAuth: () => ({
      user:
        auth.status === 'authenticated'
          ? {
              id: 'user-1',
              name: 'Ada Lovelace',
              email: 'ada@example.com',
              role: 'USER' as const,
              createdAt: '',
            }
          : null,
      status: auth.status,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    }),
  };
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App routes', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.get.mockResolvedValue({
      events: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    });
  });

  it('sends a signed-out visitor to the sign-in screen', () => {
    auth.status = 'anonymous';

    renderAt('/');

    expect(screen.getByRole('heading', { name: 'Sign in to Tessera' })).toBeInTheDocument();
  });

  it('shows the events dashboard once signed in', async () => {
    auth.status = 'authenticated';

    renderAt('/');

    expect(await screen.findByRole('heading', { name: /Find your next night out/i })).toBeInTheDocument();
  });

  it('renders the 404 page for an unknown address', () => {
    auth.status = 'anonymous';

    renderAt('/no-such-page');

    expect(
      screen.getByRole('heading', { name: 'This page is not on the guest list.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to events/ })).toHaveAttribute('href', '/');
  });

  it('keeps signed-in visitors out of the auth screens', async () => {
    auth.status = 'authenticated';

    renderAt('/login');

    expect(await screen.findByRole('heading', { name: /Find your next night out/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sign in to Tessera' })).not.toBeInTheDocument();
  });

  it('waits for the session before deciding where to go', () => {
    auth.status = 'loading';

    renderAt('/');

    expect(screen.getByText(/Checking your session/)).toBeInTheDocument();
  });
});
