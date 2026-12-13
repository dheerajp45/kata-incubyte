import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AddSeatsDialog } from './AddSeatsDialog';
import { ApiError } from '@/lib/api';
import type { EventRecord } from '@/types/api';

const mocks = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, api: { post: mocks.post } };
});

const EVENT: EventRecord = {
  id: 'event-1',
  eventCode: 'GALA-2026',
  name: 'Winter Gala',
  venue: 'Grand Hall',
  category: 'CONCERT',
  eventDate: '2027-01-20T18:30:00.000Z',
  ticketPrice: 99.5,
  seatsAvailable: 10,
  createdAt: '2026-12-13T09:00:00.000Z',
  updatedAt: '2026-12-13T09:00:00.000Z',
};

function renderDialog() {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  render(<AddSeatsDialog event={EVENT} onClose={onClose} onSaved={onSaved} />);
  return { onClose, onSaved };
}

describe('AddSeatsDialog', () => {
  beforeEach(() => {
    mocks.post.mockReset();
  });

  it('adds seats and reports the updated event', async () => {
    mocks.post.mockResolvedValue({ event: { ...EVENT, seatsAvailable: 15 } });
    const user = userEvent.setup();
    const { onSaved } = renderDialog();

    await user.clear(screen.getByLabelText('Seats to add'));
    await user.type(screen.getByLabelText('Seats to add'), '5');
    await user.click(screen.getByRole('button', { name: 'Add seats' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/events/event-1/add-seats', { seats: 5 }),
    );
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ seatsAvailable: 15 }));
  });

  it('refuses zero or negative amounts before calling the API', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.clear(screen.getByLabelText('Seats to add'));
    await user.type(screen.getByLabelText('Seats to add'), '0');
    await user.click(screen.getByRole('button', { name: 'Add seats' }));

    expect(screen.getByText('Add at least 1 seat')).toBeInTheDocument();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('shows the API reason when inventory cannot be changed', async () => {
    mocks.post.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Event not found'));
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'Add seats' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found');
  });
});
