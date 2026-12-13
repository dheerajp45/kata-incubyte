import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '@/components/Alert';
import { BookingModal } from '@/components/BookingModal';
import { Button } from '@/components/Button';
import { EventCard } from '@/components/EventCard';
import { Pagination } from '@/components/Pagination';
import { SearchFilters } from '@/components/SearchFilters';
import { SkeletonCard } from '@/components/SkeletonCard';
import { Toast } from '@/components/Toast';
import { useAuth } from '@/contexts/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { api, ApiError } from '@/lib/api';
import { EVENT_CATEGORIES } from '@/lib/format';
import { buildEventQuery, hasActiveFilters } from '@/lib/query';
import type { Filters } from '@/lib/query';
import type { Booking, EventCategory, EventListResponse, EventRecord, PageMeta } from '@/types/api';

const PAGE_SIZE = 12;

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; events: EventRecord[]; meta: PageMeta }
  | { status: 'error'; message: string };

/** Reads the filter state back out of the URL, so a refresh keeps the view. */
function filtersFromParams(params: URLSearchParams): Filters {
  const category = params.get('category');

  return {
    q: params.get('q') ?? '',
    category:
      category && EVENT_CATEGORIES.includes(category as EventCategory)
        ? (category as EventCategory)
        : 'ALL',
    from: params.get('from')?.slice(0, 10) ?? '',
    to: params.get('to')?.slice(0, 10) ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
  };
}

function pageFromParams(params: URLSearchParams): number {
  const page = Number(params.get('page') ?? 1);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export function EventsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = filtersFromParams(searchParams);
  const page = pageFromParams(searchParams);
  const activeFilters = hasActiveFilters(filters);

  // Text input is local until the debounce settles; everything else hits the
  // URL immediately so the back button and links behave.
  const [searchText, setSearchText] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(searchText, 350);

  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [refreshKey, setRefreshKey] = useState(0);
  const [bookingEvent, setBookingEvent] = useState<EventRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed === filters.q) return;

    const next = new URLSearchParams(searchParams);
    if (trimmed) next.set('q', trimmed);
    else next.delete('q');
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, filters.q, searchParams, setSearchParams]);

  const queryString = buildEventQuery({ ...filters, page, limit: PAGE_SIZE });

  useEffect(() => {
    let active = true;
    const url = activeFilters
      ? `/events/search?${queryString}`
      : `/events?${queryString}`;

    api
      .get<EventListResponse>(url)
      .then((response) => {
        if (!active) return;
        setState({ status: 'ready', events: response.events, meta: response.meta });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          status: 'error',
          message:
            error instanceof ApiError
              ? error.message
              : 'Could not load events. Please try again.',
        });
      });

    return () => {
      active = false;
    };
  }, [queryString, activeFilters, refreshKey]);

  const dismissToast = () => setToast(null);

  const updateFilters = (patch: Partial<Filters>) => {
    const next = new URLSearchParams(searchParams);

    for (const [key, value] of Object.entries(patch)) {
      if (!value || (key === 'category' && value === 'ALL')) next.delete(key);
      else next.set(key, String(value));
    }

    next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const handleFilterChange = (patch: Partial<Filters>) => {
    const { q, ...rest } = patch;
    if (q !== undefined) setSearchText(q);
    if (Object.keys(rest).length > 0) updateFilters(rest);
  };

  const clearFilters = () => {
    setSearchText('');
    const next = new URLSearchParams();
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const changePage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
  };

  const retry = () => {
    setState({ status: 'loading' });
    setRefreshKey((key) => key + 1);
  };

  const handleBooked = (booking: Booking) => {
    setBookingEvent(null);
    setToast(
      `Booked ${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'} for ${booking.event.name}.`,
    );
    setRefreshKey((key) => key + 1);
  };

  return (
    <div className="animate-rise">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-brand-700">
            What is on
          </p>
          <h1 className="mt-2 text-balance font-display text-4xl leading-tight sm:text-5xl">
            Find your next night out.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
            {user ? `Welcome back, ${user.name.split(' ')[0]}. ` : ''}
            Every event below is upcoming and open for booking while seats last.
          </p>
        </div>
        {user?.role === 'ADMIN' && (
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft shadow-card">
            <span className="h-2 w-2 rounded-full bg-coral-500" aria-hidden="true" />
            Admin account
          </span>
        )}
      </header>

      <div className="mt-8">
        <SearchFilters
          value={{ ...filters, q: searchText }}
          onChange={handleFilterChange}
          onClear={clearFilters}
          active={activeFilters || searchText.trim() !== ''}
        />
      </div>

      <section aria-labelledby="upcoming-heading" className="mt-8">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="upcoming-heading" className="text-lg font-semibold">
            Upcoming events
          </h2>
          {state.status === 'ready' && (
            <span className="text-sm text-ink-mute">
              {state.meta.total} {state.meta.total === 1 ? 'event' : 'events'}
            </span>
          )}
        </div>

        {state.status === 'loading' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <SkeletonCard key={index} />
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

        {state.status === 'ready' && state.events.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line bg-surface/60 px-6 py-16 text-center">
            <p className="font-display text-2xl">
              {activeFilters ? 'No events match your filters' : 'Nothing on the calendar yet'}
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
              {activeFilters
                ? 'Try a different search, widen the dates, or clear the filters.'
                : 'New events will appear here as soon as they are published.'}
            </p>
          </div>
        )}

        {state.status === 'ready' && state.events.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {state.events.map((event) => (
              <EventCard key={event.id} event={event} onBook={setBookingEvent} />
            ))}
          </div>
        )}

        {state.status === 'ready' && (
          <Pagination
            page={state.meta.page}
            totalPages={state.meta.totalPages}
            onPageChange={changePage}
          />
        )}
      </section>

      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onBooked={handleBooked}
        />
      )}

      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}
