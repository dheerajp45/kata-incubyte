import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/Alert';
import { Button } from '@/components/Button';
import { EventCard } from '@/components/EventCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { useAuth } from '@/contexts/AuthContext';
import { api, ApiError } from '@/lib/api';
import type { EventListResponse, EventRecord } from '@/types/api';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; events: EventRecord[]; total: number }
  | { status: 'error'; message: string };

/**
 * Upcoming events. Search, filters and booking arrive in the next phase; this
 * page proves the authenticated data path end to end.
 */
export function EventsPage() {
  const { user } = useAuth();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    api
      .get<EventListResponse>('/events?limit=12')
      .then((response) => {
        if (!active) return;
        setState({ status: 'ready', events: response.events, total: response.meta.total });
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
  }, [reloadKey]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  }, []);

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

      <section aria-labelledby="upcoming-heading" className="mt-10">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="upcoming-heading" className="text-lg font-semibold">
            Upcoming events
          </h2>
          {state.status === 'ready' && (
            <span className="text-sm text-ink-mute">
              {state.total} {state.total === 1 ? 'event' : 'events'}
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
            <p className="font-display text-2xl">Nothing on the calendar yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
              New events will appear here as soon as they are published.
            </p>
          </div>
        )}

        {state.status === 'ready' && state.events.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {state.events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
