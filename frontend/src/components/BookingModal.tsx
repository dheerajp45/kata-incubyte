import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/Alert';
import { Button } from '@/components/Button';
import { api, ApiError } from '@/lib/api';
import { formatEventDate, formatPrice } from '@/lib/format';
import type { Booking, EventRecord } from '@/types/api';

export interface BookingModalProps {
  event: EventRecord;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Ticket picker for one event.
 *
 * The stepper is bounded by the seats on screen, but the server remains the
 * authority: a 409 means someone else took the seats first, so the message is
 * shown inline instead of pretending the booking worked.
 */
export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const maxTickets = Math.max(1, event.seatsAvailable);

  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Focus moves into the dialog and Tab cycles inside it; Escape closes.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusables = (): HTMLElement[] =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      );

    focusables()[0]?.focus();

    function onKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === 'Escape') {
        keyEvent.preventDefault();
        onClose();
        return;
      }
      if (keyEvent.key !== 'Tab') return;

      const items = focusables();
      if (items.length === 0) return;

      const first = items[0]!;
      const last = items[items.length - 1]!;

      if (keyEvent.shiftKey && document.activeElement === first) {
        keyEvent.preventDefault();
        last.focus();
      } else if (!keyEvent.shiftKey && document.activeElement === last) {
        keyEvent.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const total = round2(event.ticketPrice * tickets);
  const date = formatEventDate(event.eventDate);

  async function submit() {
    setSubmitting(true);
    setError(null);

    try {
      const response = await api.post<{ booking: Booking }>(`/events/${event.id}/book`, {
        tickets,
      });
      onBooked(response.booking);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not complete the booking. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-4 backdrop-blur-sm sm:items-center"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-title"
        className="w-full max-w-md animate-scale-in rounded-3xl border border-line bg-surface p-6 shadow-lift sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-700">
              Book tickets
            </p>
            <h2 id="booking-title" className="mt-2 font-display text-2xl leading-tight">
              {event.name}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              {event.venue} · {date.full} · {date.time}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="-mr-1 -mt-1 flex h-9 w-9 items-center justify-center rounded-full text-ink-mute transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              ×
            </span>
          </button>
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-paper/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Tickets</span>
            <span className="text-xs text-ink-mute">
              {event.seatsAvailable} seat{event.seatsAvailable === 1 ? '' : 's'} available
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <StepButton
                label="Remove one ticket"
                disabled={tickets <= 1 || submitting}
                onClick={() => setTickets((current) => Math.max(1, current - 1))}
              >
                −
              </StepButton>
              <span
                data-testid="ticket-count"
                aria-live="polite"
                className="w-8 text-center font-display text-2xl"
              >
                {tickets}
              </span>
              <StepButton
                label="Add one ticket"
                disabled={tickets >= maxTickets || submitting}
                onClick={() => setTickets((current) => Math.min(maxTickets, current + 1))}
              >
                +
              </StepButton>
            </div>

            <div className="text-right">
              <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-ink-mute">
                Total
              </span>
              <span data-testid="booking-total" className="font-display text-2xl">
                {formatPrice(total)}
              </span>
            </div>
          </div>

          <p className="mt-3 text-xs text-ink-mute">
            {formatPrice(event.ticketPrice)} per ticket · no booking fees
          </p>
        </div>

        {error && (
          <div className="mt-4">
            <Alert>{error}</Alert>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
          <Button
            size="lg"
            loading={submitting}
            onClick={() => void submit()}
            className="w-full sm:w-auto sm:flex-1"
          >
            Confirm booking
          </Button>
          <Button variant="secondary" size="lg" onClick={onClose} disabled={submitting}>
            Keep browsing
          </Button>
        </div>
      </div>
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-lg font-semibold text-ink transition-colors hover:border-ink/30 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
