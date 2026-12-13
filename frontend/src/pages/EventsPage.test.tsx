import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsPage } from './EventsPage';
import { ApiError } from '@/lib/api';
import type { EventRecord } from '@/types/api';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, api: { get: mocks.get, post: mocks.post } };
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
    eventDate: '2099-01-20T18:30:00.000Z',
    ticketPrice: 99.5,
    seatsAvailable: 42,
    createdAt: '2026-12-13T09:00:00.000Z',
    updatedAt: '2026-12-13T09:00:00.000Z',
    ...overrides,
  };
}

function page(events: EventRecord[], meta: Partial<{ page: number; total: number; totalPages: number }> = {}) {
  return {
    events,
    meta: {
      page: meta.page ?? 1,
      limit: 12,
      total: meta.total ?? events.length,
      totalPages: meta.totalPages ?? 1,
    },
  };
}

function latestPath(): string {
  return mocks.get.mock.calls.at(-1)?.[0] as string;
}

function renderEvents(initial = '/') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <EventsPage />
    </MemoryRouter>,
  );
}

describe('EventsPage', () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
  });

  it('greets the user and renders the upcoming events', async () => {
    mocks.get.mockResolvedValue(
      page([
        event(),
        event({
          id: 'event-2',
          name: 'Tech Summit',
          venue: 'Convention Centre',
          category: 'CONFERENCE',
          seatsAvailable: 8,
        }),
      ]),
    );

    renderEvents();

    expect(screen.getByText(/Welcome back, Ada/)).toBeInTheDocument();
    expect(await screen.findByText('Winter Gala')).toBeInTheDocument();
    expect(screen.getByText('Tech Summit')).toBeInTheDocument();
    expect(screen.getByText(/Grand Hall/)).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(screen.getByText('8 seats left')).toBeInTheDocument();
    expect(latestPath()).toBe('/events?page=1&limit=12');
  });

  it('clearly marks sold-out and started events', async () => {
    mocks.get.mockResolvedValue(
      page([
        event({ id: 'sold', name: 'Sold Out Show', seatsAvailable: 0 }),
        event({ id: 'past', name: 'Yesterday Live', eventDate: '2020-01-01T18:30:00.000Z' }),
      ]),
    );

    renderEvents();

    expect(await screen.findByText('Sold out')).toBeInTheDocument();
    expect(screen.getByText('Started')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Book tickets' })[0]).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Book tickets' })[1]).toBeDisabled();
  });

  it('searches through /events/search once typing settles', async () => {
    mocks.get.mockResolvedValue(page([event()]));
    const user = userEvent.setup();
    renderEvents();
    await screen.findByText('Winter Gala');

    await user.type(screen.getByLabelText('Search'), 'gala');

    await waitFor(() => expect(latestPath()).toContain('/events/search?'), { timeout: 2000 });
    expect(latestPath()).toContain('q=gala');
  });

  it('filters by category without a search term', async () => {
    mocks.get.mockResolvedValue(page([event()]));
    const user = userEvent.setup();
    renderEvents();
    await screen.findByText('Winter Gala');

    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT');

    await waitFor(() => expect(latestPath()).toContain('/events/search?'));
    expect(latestPath()).toContain('category=CONCERT');
  });

  it('renders a filter-aware empty state and can clear it', async () => {
    mocks.get.mockResolvedValue(page([]));
    const user = userEvent.setup();
    renderEvents('/?q=zzz');

    expect(await screen.findByText('No events match your filters')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(latestPath()).toBe('/events?page=1&limit=12'));
  });

  it('shows a plain empty state when nothing is scheduled', async () => {
    mocks.get.mockResolvedValue(page([]));

    renderEvents();

    expect(await screen.findByText('Nothing on the calendar yet')).toBeInTheDocument();
  });

  it('pages through results', async () => {
    mocks.get.mockResolvedValueOnce(
      page([event()], { total: 20, totalPages: 2 }),
    );
    mocks.get.mockResolvedValueOnce(
      page([event({ id: 'event-2', name: 'Second Page Show' })], { page: 2, total: 20, totalPages: 2 }),
    );
    const user = userEvent.setup();
    renderEvents();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Second Page Show')).toBeInTheDocument();
    expect(latestPath()).toContain('page=2');
  });

  it('books tickets and refreshes availability', async () => {
    mocks.get
      .mockResolvedValueOnce(page([event({ seatsAvailable: 4 })]))
      .mockResolvedValueOnce(page([event({ seatsAvailable: 2 })]));
    mocks.post.mockResolvedValue({
      booking: {
        id: 'booking-1',
        tickets: 2,
        totalPrice: 199,
        status: 'CONFIRMED',
        bookedAt: '2026-12-13T10:00:00.000Z',
        cancelledAt: null,
        event: {
          id: 'event-1',
          eventCode: 'GALA-2026',
          name: 'Winter Gala',
          venue: 'Grand Hall',
          eventDate: '2099-01-20T18:30:00.000Z',
          ticketPrice: 99.5,
        },
      },
    });
    const user = userEvent.setup();
    renderEvents();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'Book tickets' }));
    await user.click(screen.getByRole('button', { name: 'Add one ticket' }));
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/events/event-1/book', { tickets: 2 }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booked 2 tickets for Winter Gala.',
    );
    await waitFor(() => expect(screen.getByText('2 seats left')).toBeInTheDocument());
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });

  it('offers a retry when loading fails', async () => {
    mocks.get
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce(page([event()]));

    renderEvents();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen.getByText('Winter Gala')).toBeInTheDocument());
    expect(mocks.get).toHaveBeenCalledTimes(2);
  });
});
