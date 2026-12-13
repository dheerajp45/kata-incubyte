import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsPage } from './EventsPage';
import { ApiError } from '@/lib/api';
import type { EventRecord } from '@/types/api';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, api: { get: mocks.get } };
});

vi.mock('@/contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useAuth: () => ({
      user: {
        id: '1',
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'USER' as const,
        createdAt: '',
      },
      status: 'authenticated' as const,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    }),
  };
});

function event(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'event-1',
    eventCode: 'GALA-2026',
    name: 'Winter Gala',
    venue: 'Grand Hall',
    category: 'CONCERT',
    eventDate: '2027-01-20T18:30:00.000Z',
    ticketPrice: 99.5,
    seatsAvailable: 42,
    createdAt: '2026-12-13T09:00:00.000Z',
    updatedAt: '2026-12-13T09:00:00.000Z',
    ...overrides,
  };
}

function renderEvents() {
  return render(
    <MemoryRouter>
      <EventsPage />
    </MemoryRouter>,
  );
}

describe('EventsPage', () => {
  beforeEach(() => {
    mocks.get.mockReset();
  });

  it('greets the user and renders the upcoming events', async () => {
    mocks.get.mockResolvedValue({
      events: [
        event(),
        event({
          id: 'event-2',
          name: 'Tech Summit',
          venue: 'Convention Centre',
          category: 'CONFERENCE',
          seatsAvailable: 8,
        }),
      ],
      meta: { page: 1, limit: 12, total: 2, totalPages: 1 },
    });

    renderEvents();

    expect(screen.getByText(/Welcome back, Ada/)).toBeInTheDocument();
    expect(await screen.findByText('Winter Gala')).toBeInTheDocument();
    expect(screen.getByText('Tech Summit')).toBeInTheDocument();
    expect(screen.getByText(/Grand Hall/)).toBeInTheDocument();
    expect(screen.getByText('42 seats left')).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith('/events?limit=12');
  });

  it('marks sold-out events clearly', async () => {
    mocks.get.mockResolvedValue({
      events: [event({ seatsAvailable: 0 })],
      meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });

    renderEvents();

    expect(await screen.findByText('Sold out')).toBeInTheDocument();
  });

  it('shows an empty state when nothing is scheduled', async () => {
    mocks.get.mockResolvedValue({
      events: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    });

    renderEvents();

    expect(await screen.findByText('Nothing on the calendar yet')).toBeInTheDocument();
  });

  it('offers a retry when loading fails', async () => {
    mocks.get
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce({
        events: [event()],
        meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
      });

    renderEvents();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen.getByText('Winter Gala')).toBeInTheDocument());
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });
});
