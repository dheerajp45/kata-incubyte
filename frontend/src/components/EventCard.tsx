import type { EventRecord } from '@/types/api';
import { CATEGORY_LABEL, CATEGORY_STYLE, formatEventDate, formatPrice, seatsLabel } from '@/lib/format';

interface EventCardProps {
  event: EventRecord;
}

/**
 * Presentation-only card. Booking controls arrive in the next phase; this
 * keeps the dashboard honest until the flow exists.
 */
export function EventCard({ event }: EventCardProps) {
  const date = formatEventDate(event.eventDate);
  const soldOut = event.seatsAvailable === 0;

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

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-line/70 pt-4">
        <div>
          <p className="text-lg font-bold">{formatPrice(event.ticketPrice)}</p>
          <p className="text-xs text-ink-mute">per ticket</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            soldOut
              ? 'bg-danger-100 text-danger-600'
              : event.seatsAvailable <= 10
                ? 'bg-coral-100 text-coral-600'
                : 'bg-success-100 text-success-600'
          }`}
        >
          {seatsLabel(event.seatsAvailable)}
        </span>
      </div>
    </article>
  );
}
