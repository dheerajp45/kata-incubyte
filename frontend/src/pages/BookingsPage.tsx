import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/Alert';
import { BookingCard } from '@/components/BookingCard';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Pagination } from '@/components/Pagination';
import { Toast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import type { Booking, BookingListResponse, PageMeta } from '@/types/api';

const PAGE_SIZE = 10;

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; bookings: Booking[]; meta: PageMeta }
  | { status: 'error'; message: string };

/**
 * The caller's booking history.
 *
 * Cancelling is optimistic: the row flips immediately, and if the API refuses
 * the previous list is restored with the server's reason. The events page
 * refetches on mount, so seat counts elsewhere are fresh after a cancellation.
 */
export function BookingsPage() {
  const [page, setPage] = useState(1);
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [refreshKey, setRefreshKey] = useState(0);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    api
      .get<BookingListResponse>(`/bookings/me?page=${page}&limit=${PAGE_SIZE}`)
      .then((response) => {
        if (!active) return;
        setState({ status: 'ready', bookings: response.bookings, meta: response.meta });
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setState({
          status: 'error',
          message:
            caught instanceof ApiError
              ? caught.message
              : 'Could not load your bookings. Please try again.',
        });
      });

    return () => {
      active = false;
    };
  }, [page, refreshKey]);

  function replaceBooking(id: string, next: Booking) {
    setState((current) =>
      current.status !== 'ready'
        ? current
        : { ...current, bookings: current.bookings.map((item) => (item.id === id ? next : item)) },
    );
  }

  async function confirmCancel() {
    const target = cancelTarget;
    if (!target) return;

    const snapshot = state;
    setCancelling(true);
    setError(null);

    replaceBooking(target.id, {
      ...target,
      status: 'CANCELLED',
      cancelledAt: new Date().toISOString(),
    });

    try {
      const response = await api.post<{ booking: Booking }>(`/bookings/${target.id}/cancel`);
      replaceBooking(target.id, response.booking);
      setToast(
        `Booking cancelled - ${target.tickets} ${target.tickets === 1 ? 'seat' : 'seats'} returned to ${target.event.name}.`,
      );
    } catch (caught) {
      setState(snapshot);
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not cancel this booking. Please try again.',
      );
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  }

  function retry() {
    setState({ status: 'loading' });
    setRefreshKey((key) => key + 1);
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-brand-700">
            Your tickets
          </p>
          <h1 className="mt-2 font-display text-4xl leading-tight sm:text-5xl">My bookings</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
            Everything you have booked, newest first. Cancel while the doors are still shut and the
            seats go back on sale.
          </p>
        </div>
        <Link to="/">
          <Button variant="secondary">Browse events</Button>
        </Link>
      </header>

      {error && (
        <div className="mt-6 max-w-xl">
          <Alert>{error}</Alert>
        </div>
      )}

      <section aria-labelledby="bookings-heading" className="mt-8">
        <h2 id="bookings-heading" className="sr-only">
          Booking history
        </h2>

        {state.status === 'loading' && (
          <div className="space-y-3" role="status" aria-label="Loading bookings">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="skeleton h-32 rounded-3xl" />
            ))}
          </div>
        )}

        {state.status === 'error' && (
          <div className="max-w-xl space-y-4">
            <Alert>{state.message}</Alert>
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          </div>
        )}

        {state.status === 'ready' && state.bookings.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line bg-surface/60 px-6 py-16 text-center">
            <p className="font-display text-2xl">No bookings yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
              Pick something from the calendar and your tickets will show up here.
            </p>
            <Link to="/" className="mt-6 inline-block">
              <Button>Browse events</Button>
            </Link>
          </div>
        )}

        {state.status === 'ready' && state.bookings.length > 0 && (
          <div className="space-y-3">
            {state.bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onCancel={setCancelTarget}
                cancelling={cancelling && cancelTarget?.id === booking.id}
              />
            ))}
          </div>
        )}

        {state.status === 'ready' && (
          <Pagination
            page={state.meta.page}
            totalPages={state.meta.totalPages}
            onPageChange={setPage}
          />
        )}
      </section>

      {cancelTarget && (
        <ConfirmDialog
          title="Cancel this booking?"
          description={`${cancelTarget.tickets} ${
            cancelTarget.tickets === 1 ? 'seat' : 'seats'
          } for ${cancelTarget.event.name} will be released. This cannot be undone.`}
          confirmLabel="Yes, cancel it"
          busy={cancelling}
          onConfirm={() => void confirmCancel()}
          onCancel={() => {
            if (!cancelling) setCancelTarget(null);
          }}
        />
      )}

      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
}
