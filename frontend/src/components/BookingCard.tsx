import { Button } from '@/components/Button';
import { canCancelBooking } from '@/lib/bookings';
import { formatDateTime, formatEventDate, formatPrice } from '@/lib/format';
import type { Booking } from '@/types/api';

interface BookingCardProps {
  booking: Booking;
  onCancel: (booking: Booking) => void;
  cancelling?: boolean;
}

export function BookingCard({ booking, onCancel, cancelling = false }: BookingCardProps) {
  const cancelled = booking.status === 'CANCELLED';
  const date = formatEventDate(booking.event.eventDate);

  return (
    <article
      className={`rounded-3xl border p-5 shadow-card transition-colors ${
        cancelled ? 'border-line/60 bg-paper/50 opacity-75' : 'border-line bg-surface'
      }`}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <div className="shrink-0 rounded-2xl border border-line bg-paper px-3 py-2 text-center leading-none">
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-ink-mute">
              {date.month}
            </span>
            <span className="mt-1 block font-display text-2xl">{date.day}</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl leading-snug">{booking.event.name}</h3>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] ${
                  cancelled
                    ? 'bg-[#ece7de] text-ink-soft'
                    : 'bg-success-100 text-success-600'
                }`}
              >
                {cancelled ? 'Cancelled' : 'Confirmed'}
              </span>
            </div>

            <p className="mt-1 truncate text-sm text-ink-soft">
              {booking.event.venue} · {date.full} · {date.time}
            </p>
            <p className="mt-2 text-sm text-ink-mute">
              {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} · booked{' '}
              {formatDateTime(booking.bookedAt)}
            </p>
            {cancelled && booking.cancelledAt && (
              <p className="mt-1 text-xs text-ink-mute">
                Cancelled {formatDateTime(booking.cancelledAt)} · seats returned
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-end justify-between gap-3 sm:flex-col sm:items-end">
          <div className="sm:text-right">
            <p className="text-lg font-bold">{formatPrice(booking.totalPrice)}</p>
            <p className="text-xs text-ink-mute">total paid</p>
          </div>

          {canCancelBooking(booking) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onCancel(booking)}
              disabled={cancelling}
              aria-busy={cancelling || undefined}
            >
              {cancelling ? 'Cancelling…' : 'Cancel booking'}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
