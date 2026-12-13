import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminEventForm } from './AdminEventForm';
import { ApiError } from '@/lib/api';
import type { EventRecord } from '@/types/api';

const mocks = vi.hoisted(() => ({ post: vi.fn(), put: vi.fn() }));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, api: { post: mocks.post, put: mocks.put } };
});

const EVENT: EventRecord = {
  id: 'event-1',
  eventCode: 'GALA-2026',
  name: 'Winter Gala',
  venue: 'Grand Hall',
  category: 'CONCERT',
  eventDate: '2027-01-20T18:30:00.000Z',
  ticketPrice: 99.5,
  seatsAvailable: 100,
  createdAt: '2026-12-13T09:00:00.000Z',
  updatedAt: '2026-12-13T09:00:00.000Z',
};

function renderForm(props: Partial<Parameters<typeof AdminEventForm>[0]> = {}) {
  const onClose = vi.fn();
  const onSaved = vi.fn();

  render(<AdminEventForm onClose={onClose} onSaved={onSaved} {...props} />);

  return { onClose, onSaved };
}

async function fillCreateForm(date = '2027-01-20T18:30') {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Event code'), 'gala-2026');
  await user.type(screen.getByLabelText('Name'), 'Winter Gala');
  await user.type(screen.getByLabelText('Venue'), 'Grand Hall');
  await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT');
  fireEvent.change(screen.getByLabelText('Event date'), { target: { value: date } });
  await user.clear(screen.getByLabelText('Ticket price'));
  await user.type(screen.getByLabelText('Ticket price'), '99.5');
  await user.clear(screen.getByLabelText('Seats available'));
  await user.type(screen.getByLabelText('Seats available'), '100');
  return user;
}

describe('AdminEventForm', () => {
  beforeEach(() => {
    mocks.post.mockReset();
    mocks.put.mockReset();
  });

  it('creates an event with a normalised code and ISO date', async () => {
    const { onSaved } = renderForm();
    mocks.post.mockResolvedValue({ event: EVENT });
    const user = await fillCreateForm();

    await user.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/events', {
        eventCode: 'GALA-2026',
        name: 'Winter Gala',
        venue: 'Grand Hall',
        category: 'CONCERT',
        eventDate: new Date('2027-01-20T18:30').toISOString(),
        ticketPrice: 99.5,
        seatsAvailable: 100,
      }),
    );
    expect(onSaved).toHaveBeenCalledWith(EVENT);
  });

  it('rejects a date in the past before calling the API', async () => {
    renderForm();
    const user = await fillCreateForm('2020-01-01T10:00');

    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(screen.getByText('Event date must be in the future')).toBeInTheDocument();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('puts a duplicate-code conflict on the event code field', async () => {
    renderForm();
    mocks.post.mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'Event code "GALA-2026" is already in use'),
    );
    const user = await fillCreateForm();

    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(await screen.findByText('Event code "GALA-2026" is already in use')).toBeInTheDocument();
    expect(screen.getByLabelText('Event code')).toHaveAttribute('aria-invalid', 'true');
  });

  it('prefills an existing event and sends a PUT on save', async () => {
    const { onSaved } = renderForm({ event: EVENT });
    mocks.put.mockResolvedValue({ event: { ...EVENT, name: 'Spring Gala' } });
    const user = userEvent.setup();

    expect(screen.getByRole('heading', { name: 'Edit event' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Winter Gala');

    await user.clear(screen.getByLabelText('Name'));
    await user.type(screen.getByLabelText('Name'), 'Spring Gala');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(mocks.put).toHaveBeenCalledWith(
        '/events/event-1',
        expect.objectContaining({ name: 'Spring Gala', eventCode: 'GALA-2026' }),
      ),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it('requires a name and a venue', async () => {
    renderForm();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Venue is required')).toBeInTheDocument();
    expect(mocks.post).not.toHaveBeenCalled();
  });
});
