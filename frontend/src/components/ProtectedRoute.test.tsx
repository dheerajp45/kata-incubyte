import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute';
import type { User } from '@/types/api';

const auth = vi.hoisted(() => ({
  status: 'anonymous' as 'anonymous' | 'authenticated' | 'loading',
  user: null as User | null,
}));

vi.mock('@/contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, useAuth: () => ({ ...auth, login: vi.fn(), register: vi.fn(), logout: vi.fn() }) };
});

function renderProtected(initial = '/') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<p>private events</p>} />
        </Route>
        <Route path="/login" element={<p>login screen</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  it('redirects signed-out visitors to the login screen', () => {
    auth.status = 'anonymous';
    auth.user = null;

    renderProtected();

    expect(screen.getByText('login screen')).toBeInTheDocument();
    expect(screen.queryByText('private events')).not.toBeInTheDocument();
  });

  it('shows a loader while the session is being checked', () => {
    auth.status = 'loading';

    renderProtected();

    expect(screen.getByRole('status')).toHaveTextContent('Checking your session');
  });

  it('renders the protected page for signed-in users', () => {
    auth.status = 'authenticated';
    auth.user = { id: '1', name: 'Ada', email: 'ada@example.com', role: 'USER', createdAt: '' };

    renderProtected();

    expect(screen.getByText('private events')).toBeInTheDocument();
  });
});

describe('PublicOnlyRoute', () => {
  function renderPublic() {
    return render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<p>login screen</p>} />
          </Route>
          <Route path="/" element={<p>private events</p>} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('lets signed-out visitors see the auth screens', () => {
    auth.status = 'anonymous';

    renderPublic();

    expect(screen.getByText('login screen')).toBeInTheDocument();
  });

  it('sends signed-in users to the events page', () => {
    auth.status = 'authenticated';
    auth.user = { id: '1', name: 'Ada', email: 'ada@example.com', role: 'USER', createdAt: '' };

    renderPublic();

    expect(screen.getByText('private events')).toBeInTheDocument();
  });
});
