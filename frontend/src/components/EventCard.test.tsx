import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from './EventCard';
import type { EventRecord } from '@/types/api';

const FUTURE = '2099-05-20T18:30:00.000Z';
const PAST = '2020-01-01T18:30:00.000Z';

function event(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'event-1',
    eventCode: 'GALA-2026',
    name: 'Winter Gala',
    venue: 'Grand Hall',
    category: 'CONCERT',
    eventDate: FUTURE,
    ticketPrice: 99.5,
    seatsAvailable: 42,
    createdAt: '2026-12-13T09:00:00.000Z',
    updatedAt: '2026-12-13T09:00:00.000Z',
    ...overrides,
  };
}

describe('EventCard', () => {
  it('shows the event details, price and availability', () => {
    render(<EventCard event={event()} onBook={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Winter Gala' })).toBeInTheDocument();
    expect(screen.getByText(/Grand Hall/)).toBeInTheDocument();
    expect(screen.getByText('$99.50')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(screen.getByText('42 seats left')).toBeInTheDocument();
  });

  it('warns when stock is low', () => {
    render(<EventCard event={event({ seatsAvailable: 3 })} onBook={vi.fn()} />);

    expect(screen.getByText('Only 3 left')).toBeInTheDocument();
  });

  it('disables booking and explains why when sold out', () => {
    render(<EventCard event={event({ seatsAvailable: 0 })} onBook={vi.fn()} />);

    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book tickets' })).toBeDisabled();
    expect(screen.getByText('This event is sold out')).toBeInTheDocument();
  });

  it('disables booking once the event has started', () => {
    render(<EventCard event={event({ eventDate: PAST })} onBook={vi.fn()} />);

    expect(screen.getByText('Started')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book tickets' })).toBeDisabled();
    expect(screen.getByText('Booking closed - this event has already started')).toBeInTheDocument();
  });

  it('opens the booking flow for an available event', async () => {
    const onBook = vi.fn();
    const user = userEvent.setup();
    render(<EventCard event={event()} onBook={onBook} />);

    await user.click(screen.getByRole('button', { name: 'Book tickets' }));

    expect(onBook).toHaveBeenCalledWith(expect.objectContaining({ id: 'event-1' }));
  });
});
