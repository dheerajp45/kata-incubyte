import { useEffect, useState } from 'react';
import { AddSeatsDialog } from '@/components/AddSeatsDialog';
import { AdminEventForm } from '@/components/AdminEventForm';
import { Alert } from '@/components/Alert';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { formatEventDate, formatPrice } from '@/lib/format';
import type { AdminSummary, EventListResponse, EventRecord } from '@/types/api';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; summary: AdminSummary; events: EventRecord[] }
  | { status: 'error'; message: string };

type FormState = { mode: 'create' } | { mode: 'edit'; event: EventRecord };

/**
 * The catalogue console: one screen for the numbers and the events.
 *
 * Every mutation closes the dialog, refetches the summary and the list, and
 * reports the result. No local arithmetic means the tiles and rows cannot drift
 * from the server.
 */
export function AdminPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [refreshKey, setRefreshKey] = useState(0);
  const [formState, setFormState] = useState<FormState | null>(null);
  const [seatsTarget, setSeatsTarget] = useState<EventRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get<{ summary: AdminSummary }>('/admin/summary'),
      api.get<EventListResponse>('/events?limit=50'),
    ])
      .then(([summaryResponse, eventsResponse]) => {
        if (!active) return;
        setState({
          status: 'ready',
          summary: summaryResponse.summary,
          events: eventsResponse.events,
        });
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setState({
          status: 'error',
          message:
            caught instanceof ApiError
              ? caught.message
              : 'Could not load the admin dashboard. Please try again.',
        });
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  function reload() {
    setError(null);
    setRefreshKey((key) => key + 1);
  }

  function retry() {
    setState({ status: 'loading' });
    reload();
  }

  function afterSave(message: string) {
    setFormState(null);
    setSeatsTarget(null);
    setToast(message);
    reload();
  }

  async function confirmDelete() {
    const target = deleteTarget;
    if (!target) return;

    setDeleting(true);
    setError(null);

    try {
      await api.delete(`/events/${target.id}`);
      setDeleteTarget(null);
      setToast(`Deleted ${target.name}.`);
      reload();
    } catch (caught) {
      setDeleteTarget(null);
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not delete this event. Please try again.',
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-brand-700">
            Admin
          </p>
          <h1 className="mt-2 text-balance font-display text-4xl leading-tight sm:text-5xl">
            Run the catalogue.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
            Publish events, top up inventory, and keep an eye on what is selling.
          </p>
        </div>
        <Button size="lg" onClick={() => setFormState({ mode: 'create' })}>
          New event
        </Button>
      </header>

      {error && (
        <div className="mt-6 max-w-2xl">
          <Alert>{error}</Alert>
        </div>
      )}

      {state.status === 'loading' && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="Loading dashboard">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="skeleton h-24 rounded-3xl" />
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div className="mt-8 max-w-xl space-y-4">
          <Alert>{state.message}</Alert>
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <section aria-label="Summary" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryTile
              label="Total events"
              value={state.summary.events}
              testId="summary-events"
            />
            <SummaryTile
              label="Upcoming"
              value={state.summary.upcoming}
              testId="summary-upcoming"
            />
            <SummaryTile
              label="Seats available"
              value={state.summary.seatsAvailable}
              testId="summary-seats"
            />
            <SummaryTile
              label="Confirmed bookings"
              value={state.summary.bookings}
              testId="summary-bookings"
            />
          </section>

          <section aria-labelledby="catalogue-heading" className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="catalogue-heading" className="text-lg font-semibold">
                Events
              </h2>
              <span className="text-sm text-ink-mute">
                {state.events.length} {state.events.length === 1 ? 'event' : 'events'}
              </span>
            </div>

            {state.events.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-line bg-surface/60 px-6 py-14 text-center">
                <p className="font-display text-2xl">No events yet</p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
                  Publish the first event and it will appear on the calendar immediately.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {state.events.map((event) => (
                  <EventRow
                    key={event.id}
                    event={event}
                    onEdit={() => setFormState({ mode: 'edit', event })}
                    onAddSeats={() => setSeatsTarget(event)}
                    onDelete={() => setDeleteTarget(event)}
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {formState && (
        <AdminEventForm
          event={formState.mode === 'edit' ? formState.event : undefined}
          onClose={() => setFormState(null)}
          onSaved={(saved) =>
            afterSave(
              formState.mode === 'edit'
                ? `Saved changes to ${saved.name}.`
                : `Published ${saved.name}.`,
            )
          }
        />
      )}

      {seatsTarget && (
        <AddSeatsDialog
          event={seatsTarget}
          onClose={() => setSeatsTarget(null)}
          onSaved={(saved) =>
            afterSave(`${saved.name} now has ${saved.seatsAvailable} seats available.`)
          }
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete this event?"
          description={`${deleteTarget.name} and its remaining inventory will be removed. Events with active bookings cannot be deleted.`}
          confirmLabel="Delete event"
          busyLabel="Deleting…"
          busy={deleting}
          onConfirm={() => void confirmDelete()}
          onCancel={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        />
      )}

      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
}

function SummaryTile({
  label,
  value,
  testId,
}: {
  label: string;
  value: number;
  testId: string;
}) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-mute">{label}</p>
      <p data-testid={testId} className="mt-2 font-display text-4xl leading-none">
        {value}
      </p>
    </div>
  );
}

function EventRow({
  event,
  onEdit,
  onAddSeats,
  onDelete,
}: {
  event: EventRecord;
  onEdit: () => void;
  onAddSeats: () => void;
  onDelete: () => void;
}) {
  const date = formatEventDate(event.eventDate);

  return (
    <li className="rounded-3xl border border-line bg-surface p-5 shadow-card">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-700">
            {event.eventCode}
          </p>
          <h3 className="mt-1 font-display text-xl leading-snug">{event.name}</h3>
          <p className="mt-1 truncate text-sm text-ink-soft">
            {event.venue} · {date.full} · {date.time}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-ink-mute">
              Seats
            </span>
            <span className="font-semibold">
              {event.seatsAvailable} {event.seatsAvailable === 1 ? 'seat' : 'seats'}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-ink-mute">
              Price
            </span>
            <span className="font-semibold">{formatPrice(event.ticketPrice)}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onEdit}>
            Edit
          </Button>
          <Button variant="secondary" size="sm" onClick={onAddSeats}>
            Add seats
          </Button>
          <Button variant="ghost" size="sm" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>
    </li>
  );
}
