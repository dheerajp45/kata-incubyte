import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert } from '@/components/Alert';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { api, ApiError } from '@/lib/api';
import type { EventRecord } from '@/types/api';

interface AddSeatsDialogProps {
  event: EventRecord;
  onClose: () => void;
  onSaved: (event: EventRecord) => void;
}

/** Inventory top-up. The API re-reads the event, so the response is the truth. */
export function AddSeatsDialog({ event, onClose, onSaved }: AddSeatsDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, onClose);

  const [seats, setSeats] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    setError(null);

    const amount = Number(seats);
    if (seats.trim() === '' || !Number.isInteger(amount) || amount < 1) {
      setFieldError('Add at least 1 seat');
      return;
    }

    setFieldError(undefined);
    setSaving(true);
    try {
      const response = await api.post<{ event: EventRecord }>(
        `/events/${event.id}/add-seats`,
        { seats: amount },
      );
      onSaved(response.event);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not add seats. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-seats-title"
        className="w-full max-w-sm animate-scale-in rounded-3xl border border-line bg-surface p-6 shadow-lift"
      >
        <h2 id="add-seats-title" className="font-display text-2xl leading-tight">
          Add seats
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          {event.name} currently has {event.seatsAvailable} seat
          {event.seatsAvailable === 1 ? '' : 's'} available.
        </p>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
          {error && <Alert>{error}</Alert>}

          <Field
            label="Seats to add"
            name="seats"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            autoFocus
            value={seats}
            onChange={(input) => setSeats(input.target.value)}
            error={fieldError}
            hint="Whole seats, at least one."
          />

          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <Button type="submit" loading={saving} className="sm:flex-1">
              Add seats
            </Button>
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
