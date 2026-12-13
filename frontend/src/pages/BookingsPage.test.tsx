import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingsPage } from './BookingsPage';
import { ApiError } from '@/lib/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import type { Booking } from '@/types/api';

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
        id: 'user-1',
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

function booking(overrides: Partial<Booking> = {}, eventDate = '2099-01-20T18:30:00.000Z'): Booking {
  return {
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
      eventDate,
      ticketPrice: 99.5,
    },
    ...overrides,
  };
}

function page(bookings: Booking[], meta: Partial<{ page: number; total: number; totalPages: number }> = {}) {
  return {
    bookings,
    meta: {
      page: meta.page ?? 1,
      limit: 10,
      total: meta.total ?? bookings.length,
      totalPages: meta.totalPages ?? 1,
    },
  };
}

function renderBookings() {
  return render(
    <MemoryRouter initialEntries={['/bookings']}>
      <Routes>
        <Route path="/bookings" element={<BookingsPage />} />
        <Route path="/" element={<p>events dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('BookingsPage', () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
  });

  it('lists each booking with tickets, total paid, status and date', async () => {
    mocks.get.mockResolvedValue(page([booking()]));

    renderBookings();

    expect(await screen.findByText('Winter Gala')).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/)).toBeInTheDocument();
    expect(screen.getByText(formatPrice(199))).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveTextContent(
      formatDateTime('2026-12-13T10:00:00.000Z'),
    );
    expect(mocks.get).toHaveBeenCalledWith('/bookings/me?page=1&limit=10');
  });

  it('offers cancellation only while the event is still ahead', async () => {
    mocks.get.mockResolvedValue(
      page([
        booking(),
        booking({ id: 'past', status: 'CANCELLED' }, '2020-01-01T18:30:00.000Z'),
      ]),
    );

    renderBookings();

    await screen.findAllByText('Winter Gala');
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(1);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
  });

  it('cancels optimistically, then confirms with the server', async () => {
    let resolveCancel!: (value: unknown) => void;
    mocks.get.mockResolvedValue(page([booking()]));
    mocks.post.mockReturnValue(
      new Promise((resolve) => {
        resolveCancel = resolve;
      }),
    );
    const user = userEvent.setup();
    renderBookings();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'Cancel booking' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Cancel this booking?');
    await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }));

    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(mocks.post).toHaveBeenCalledWith('/bookings/booking-1/cancel');
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();

    resolveCancel({
      booking: booking({ status: 'CANCELLED', cancelledAt: '2026-12-13T12:00:00.000Z' }),
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Booking cancelled');
  });

  it('rolls the row back when the server refuses the cancellation', async () => {
    mocks.get.mockResolvedValue(page([booking()]));
    mocks.post.mockRejectedValue(
      new ApiError(400, 'BAD_REQUEST', 'This event has already started; bookings can no longer be cancelled'),
    );
    const user = userEvent.setup();
    renderBookings();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'Cancel booking' }));
    await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This event has already started; bookings can no longer be cancelled',
    );
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
  });

  it('shows a muted cancelled row without a cancel action', async () => {
    mocks.get.mockResolvedValue(page([booking({ status: 'CANCELLED' })]));

    renderBookings();

    const article = await screen.findByRole('article');
    expect(within(article).getByText('Cancelled')).toBeInTheDocument();
    expect(within(article).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('invites the user to browse when there is nothing booked', async () => {
    mocks.get.mockResolvedValue(page([]));
    const user = userEvent.setup();
    renderBookings();

    expect(await screen.findByText('No bookings yet')).toBeInTheDocument();
    const link = screen.getAllByRole('link', { name: /Browse events/ })[0]!;
    expect(link).toHaveAttribute('href', '/');

    await user.click(link);
    expect(await screen.findByText('events dashboard')).toBeInTheDocument();
  });

  it('pages through a long booking history', async () => {
    mocks.get
      .mockResolvedValueOnce(page([booking()], { total: 15, totalPages: 2 }))
      .mockResolvedValueOnce(
        page([booking({ id: 'booking-2', event: { ...booking().event, name: 'Second Page Show' } })], {
          page: 2,
          total: 15,
          totalPages: 2,
        }),
      );
    const user = userEvent.setup();
    renderBookings();
    await screen.findByText('Winter Gala');

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Second Page Show')).toBeInTheDocument();
    await waitFor(() =>
      expect(mocks.get).toHaveBeenLastCalledWith('/bookings/me?page=2&limit=10'),
    );
  });
});
