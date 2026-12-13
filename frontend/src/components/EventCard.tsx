import type { EventRecord } from '@/types/api';
import { Button } from '@/components/Button';
import { CATEGORY_LABEL, CATEGORY_STYLE, formatEventDate, formatPrice, seatsLabel } from '@/lib/format';
import { availabilityLabel, bookingBlockedReason, eventAvailability } from '@/lib/events';
import type { Availability } from '@/lib/events';

const BADGE_STYLE: Record<Availability, string> = {
  AVAILABLE: 'bg-success-100 text-success-600',
  LOW: 'bg-coral-100 text-coral-600',
  SOLD_OUT: 'bg-danger-100 text-danger-600',
  STARTED: 'bg-[#ece7de] text-ink-soft',
};

interface EventCardProps {
  event: EventRecord;
  onBook: (event: EventRecord) => void;
}

/**
 * Presentation-only card. Booking eligibility is derived from the same facts
 * the API enforces (start time and seats), so the button never lies.
 */
export function EventCard({ event, onBook }: EventCardProps) {
  const date = formatEventDate(event.eventDate);
  const availability = eventAvailability(event);
  const blockedReason = bookingBlockedReason(event);
  const reasonId = `event-${event.id}-booking-reason`;
  const showSeatCount = availability === 'AVAILABLE' || availability === 'LOW';

  return (
    <article className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="flex items-start justify-between gap-3">
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${CATEGORY_STYLE[event.category]}`}
        >
          {CATEGORY_LABEL[event.category]}
        </span>

        <time dateTime={event.eventDate} className="text-right leading-none">
          <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-ink-mute">
            {date.month}
          </span>
          <span className="mt-1 block font-display text-3xl">{date.day}</span>
        </time>
      </div>

      <h2 className="mt-5 text-balance font-display text-xl leading-snug">{event.name}</h2>
      <p className="mt-2 text-sm text-ink-soft">
        {event.venue} · {date.weekday} {date.time}
      </p>

      <div className="mt-5 flex items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${BADGE_STYLE[availability]}`}
        >
          {availabilityLabel(availability, event.seatsAvailable)}
        </span>
        {showSeatCount && (
          <span className="text-xs text-ink-mute">{seatsLabel(event.seatsAvailable)}</span>
        )}
      </div>

      <div className="mt-auto border-t border-line/70 pt-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-lg font-bold">{formatPrice(event.ticketPrice)}</p>
            <p className="text-xs text-ink-mute">per ticket</p>
          </div>

          <Button
            size="sm"
            onClick={() => onBook(event)}
            disabled={blockedReason !== null}
            aria-describedby={blockedReason ? reasonId : undefined}
          >
            Book tickets
          </Button>
        </div>

        {blockedReason && (
          <p id={reasonId} className="mt-2 text-xs font-medium text-ink-mute">
            {blockedReason}
          </p>
        )}
      </div>
    </article>
  );
}
