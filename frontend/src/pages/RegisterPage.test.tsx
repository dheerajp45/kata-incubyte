import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegisterPage } from './RegisterPage';
import { ApiError } from '@/lib/api';

const mocks = vi.hoisted(() => ({ register: vi.fn() }));

vi.mock('@/contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useAuth: () => ({
      user: null,
      status: 'anonymous' as const,
      login: vi.fn(),
      register: mocks.register,
      logout: vi.fn(),
    }),
  };
});

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<p>events dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function fillForm(password = 'correct-horse', confirm = password) {
  renderRegister();
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Full name'), 'Ada Lovelace');
  await user.type(screen.getByLabelText('Email'), 'ada@example.com');
  await user.type(screen.getByLabelText('Password'), password);
  await user.type(screen.getByLabelText('Confirm password'), confirm);
  return user;
}

describe('RegisterPage', () => {
  beforeEach(() => {
    mocks.register.mockReset();
  });

  it('explains when the passwords do not match', async () => {
    const user = await fillForm('correct-horse', 'different-horse');

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it('requires a password of at least 8 characters', async () => {
    const user = await fillForm('short', 'short');

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument();
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it('registers and lands on the events dashboard', async () => {
    mocks.register.mockResolvedValue(undefined);
    const user = await fillForm();

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(mocks.register).toHaveBeenCalledWith('Ada Lovelace', 'ada@example.com', 'correct-horse');
    expect(await screen.findByText('events dashboard')).toBeInTheDocument();
  });

  it('surfaces a duplicate-email conflict from the API', async () => {
    mocks.register.mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'An account with this email already exists'),
    );
    const user = await fillForm();

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists',
    );
  });
});
