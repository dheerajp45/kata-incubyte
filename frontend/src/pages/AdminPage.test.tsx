import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPage } from './AdminPage';
import { ApiError } from '@/lib/api';
import type { EventRecord } from '@/types/api';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, api: mocks };
});

vi.mock('@/contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useAuth: () => ({
      user: {
        id: 'admin-1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'ADMIN' as const,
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
    seatsAvailable: 10,
    createdAt: '2026-12-13T09:00:00.000Z',
    updatedAt: '2026-12-13T09:00:00.000Z',
    ...overrides,
  };
}

let events: EventRecord[];

function summary() {
  return { events: 1, upcoming: 1, seatsAvailable: 10, bookings: 4 };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AdminPage />
    </MemoryRouter>,
  );
}

describe('AdminPage', () => {
  beforeEach(() => {
    events = [event()];
    mocks.get.mockReset();
    mocks.post.mockReset();
    mocks.put.mockReset();
    mocks.delete.mockReset();

    mocks.get.mockImplementation((path: string) => {
      if (path === '/admin/summary') return Promise.resolve({ summary: summary() });
      if (path.startsWith('/events')) {
        return Promise.resolve({
          events,
          meta: { page: 1, limit: 50, total: events.length, totalPages: 1 },
        });
      }
      return Promise.reject(new Error(`Unexpected path ${path}`));
    });
  });

  it('renders the summary counts and the event catalogue', async () => {
    renderPage();

    expect(await screen.findByText('Winter Gala')).toBeInTheDocument();
    expect(screen.getByText('GALA-2026')).toBeInTheDocument();
    expect(screen.getByText('Total events')).toBeInTheDocument();
    expect(screen.getByText('Upcoming')).toBeInTheDocument();
    expect(screen.getByText('Seats available')).toBeInTheDocument();
    expect(screen.getByText('Confirmed bookings')).toBeInTheDocument();
    expect(screen.getByTestId('summary-events')).toHaveTextContent('1');
    expect(screen.getByTestId('summary-bookings')).toHaveTextContent('4');
    expect(screen.getByText('10 seats')).toBeInTheDocument();
  });

  it('opens the create form from the primary action', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'New event' }));

    expect(screen.getByRole('dialog')).toHaveAccessibleName('New event');
  });

  it('deletes an event after confirmation and removes the row', async () => {
    mocks.delete.mockImplementation(() => {
      events = [];
      return Promise.resolve(undefined);
    });
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Delete this event?');
    await user.click(screen.getByRole('button', { name: 'Delete event' }));

    await waitFor(() => expect(mocks.delete).toHaveBeenCalledWith('/events/event-1'));
    await waitFor(() => expect(screen.queryByText('Winter Gala')).not.toBeInTheDocument());
    expect(await screen.findByText('No events yet')).toBeInTheDocument();
  });

  it('explains a refused delete and keeps the event', async () => {
    mocks.delete.mockRejectedValue(
      new ApiError(
        409,
        'CONFLICT',
        'Event still has 2 active bookings. Cancel them before deleting the event.',
      ),
    );
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete event' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Event still has 2 active bookings. Cancel them before deleting the event.',
    );
    expect(screen.getByText('Winter Gala')).toBeInTheDocument();
  });

  it('adds seats and shows the new inventory', async () => {
    mocks.post.mockImplementation(() => {
      const updated = event({ seatsAvailable: 15 });
      events = [updated];
      return Promise.resolve({ event: updated });
    });
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'Add seats' }));
    const dialog = screen.getByRole('dialog');
    await user.clear(within(dialog).getByLabelText('Seats to add'));
    await user.type(within(dialog).getByLabelText('Seats to add'), '5');
    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/events/event-1/add-seats', { seats: 5 }),
    );
    await waitFor(() => expect(screen.getByText('15 seats')).toBeInTheDocument());
  });

  it('offers a retry when the dashboard cannot load', async () => {
    mocks.get.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'));

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen.getByText('Winter Gala')).toBeInTheDocument());
  });
});
