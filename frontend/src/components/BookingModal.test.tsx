import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingModal } from './BookingModal';
import { ApiError } from '@/lib/api';
import type { Booking, EventRecord } from '@/types/api';

const mocks = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, api: { post: mocks.post } };
});

function event(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'event-1',
    eventCode: 'GALA-2026',
    name: 'Winter Gala',
    venue: 'Grand Hall',
    category: 'CONCERT',
    eventDate: '2099-05-20T18:30:00.000Z',
    ticketPrice: 99.5,
    seatsAvailable: 4,
    createdAt: '2026-12-13T09:00:00.000Z',
    updatedAt: '2026-12-13T09:00:00.000Z',
    ...overrides,
  };
}

function booking(tickets: number): Booking {
  return {
    id: 'booking-1',
    tickets,
    totalPrice: 99.5 * tickets,
    status: 'CONFIRMED',
    bookedAt: '2026-12-13T10:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'event-1',
      eventCode: 'GALA-2026',
      name: 'Winter Gala',
      venue: 'Grand Hall',
      eventDate: '2099-05-20T18:30:00.000Z',
      ticketPrice: 99.5,
    },
  };
}

function renderModal(props: Partial<Parameters<typeof BookingModal>[0]> = {}) {
  const onClose = vi.fn();
  const onBooked = vi.fn();
  render(
    <BookingModal
      event={event()}
      onClose={onClose}
      onBooked={onBooked}
      {...props}
    />,
  );
  return { onClose, onBooked };
}

describe('BookingModal', () => {
  beforeEach(() => {
    mocks.post.mockReset();
  });

  it('starts at one ticket and previews the total', () => {
    renderModal();

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Winter Gala/ })).toBeInTheDocument();
    expect(screen.getByTestId('ticket-count')).toHaveTextContent('1');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('$99.50');
  });

  it('cannot go below one ticket', () => {
    renderModal();

    expect(screen.getByRole('button', { name: 'Remove one ticket' })).toBeDisabled();
  });

  it('cannot exceed the seats available', async () => {
    const user = userEvent.setup();
    renderModal({ event: event({ seatsAvailable: 2 }) });

    await user.click(screen.getByRole('button', { name: 'Add one ticket' }));
    expect(screen.getByTestId('ticket-count')).toHaveTextContent('2');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('$199.00');
    expect(screen.getByRole('button', { name: 'Add one ticket' })).toBeDisabled();
  });

  it('books the chosen number of tickets and reports the booking', async () => {
    mocks.post.mockResolvedValue({ booking: booking(2) });
    const user = userEvent.setup();
    const { onBooked } = renderModal();

    await user.click(screen.getByRole('button', { name: 'Add one ticket' }));
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/events/event-1/book', { tickets: 2 }),
    );
    expect(onBooked).toHaveBeenCalledWith(expect.objectContaining({ id: 'booking-1' }));
  });

  it('shows the API reason when the seats are gone', async () => {
    mocks.post.mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'Not enough seats available for this event'),
    );
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Not enough seats available for this event',
    );
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal();

    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
