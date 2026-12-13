import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert } from '@/components/Alert';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { api, ApiError } from '@/lib/api';
import { CATEGORY_LABEL, EVENT_CATEGORIES } from '@/lib/format';
import type { EventCategory, EventRecord } from '@/types/api';

export interface AdminEventFormProps {
  /** Present when editing; absent when creating. */
  event?: EventRecord;
  onClose: () => void;
  onSaved: (event: EventRecord) => void;
}

interface FormState {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  eventDate: string;
  ticketPrice: string;
  seatsAvailable: string;
}

function toFormState(event?: EventRecord): FormState {
  return {
    eventCode: event?.eventCode ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? 'CONCERT',
    eventDate: event ? toLocalInput(event.eventDate) : '',
    ticketPrice: event ? String(event.ticketPrice) : '',
    seatsAvailable: event ? String(event.seatsAvailable) : '',
  };
}

/** datetime-local needs the local wall-clock time, not the UTC ISO string. */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

const CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]*$/;

/**
 * Create/edit dialog for an event.
 *
 * Client validation mirrors the API so obvious mistakes never cost a round
 * trip, but the server stays the authority: its field errors are merged into
 * the same slots, and anything else becomes a form-level message.
 */
export function AdminEventForm({ event, onClose, onSaved }: AdminEventFormProps) {
  const editing = Boolean(event);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, onClose);

  const [form, setForm] = useState<FormState>(() => toFormState(event));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const title = editing ? 'Edit event' : 'New event';

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    setFormError(null);

    const clientErrors = validate(form, editing);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    const eventDate = new Date(form.eventDate);
    const payload = {
      eventCode: form.eventCode.trim().toUpperCase(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      eventDate: eventDate.toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    };

    setSaving(true);
    try {
      const response = editing
        ? await api.put<{ event: EventRecord }>(`/events/${event!.id}`, payload)
        : await api.post<{ event: EventRecord }>('/events', payload);

      onSaved(response.event);
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (Object.keys(caught.fieldErrors).length > 0) {
          setErrors(caught.fieldErrors);
        } else if (caught.status === 409 && /code/i.test(caught.message)) {
          // The service rejects duplicate codes without field details.
          setErrors({ eventCode: caught.message });
        } else {
          setFormError(caught.message);
        }
      } else {
        setFormError('Could not save this event. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/45 p-4 py-10 backdrop-blur-sm">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-form-title"
        className="w-full max-w-2xl animate-scale-in rounded-3xl border border-line bg-surface p-6 shadow-lift sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-700">
              {editing ? 'Maintain the catalogue' : 'Publish something new'}
            </p>
            <h2 id="event-form-title" className="mt-2 font-display text-3xl leading-tight">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="-mr-1 -mt-1 flex h-9 w-9 items-center justify-center rounded-full text-ink-mute transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              ×
            </span>
          </button>
        </div>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit} noValidate>
          {formError && <Alert>{formError}</Alert>}

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Event code"
              name="eventCode"
              value={form.eventCode}
              onChange={(input) => update('eventCode', input.target.value)}
              error={errors.eventCode}
              hint="Uppercased automatically. Letters, numbers and hyphens."
              placeholder="GALA-2026"
            />
            <Field
              label="Name"
              name="name"
              value={form.name}
              onChange={(input) => update('name', input.target.value)}
              error={errors.name}
              placeholder="Winter Gala"
            />
            <Field
              label="Venue"
              name="venue"
              value={form.venue}
              onChange={(input) => update('venue', input.target.value)}
              error={errors.venue}
              placeholder="Grand Hall"
              className="sm:col-span-2"
            />

            <div>
              <label htmlFor="event-category" className="mb-1.5 block text-sm font-semibold text-ink">
                Category
              </label>
              <select
                id="event-category"
                name="category"
                value={form.category}
                onChange={(input) => update('category', input.target.value as EventCategory)}
                className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-[15px] hover:border-ink/25 focus:border-brand-500"
              >
                {EVENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {CATEGORY_LABEL[category]}
                  </option>
                ))}
              </select>
            </div>

            <Field
              label="Event date"
              name="eventDate"
              type="datetime-local"
              value={form.eventDate}
              onChange={(input) => update('eventDate', input.target.value)}
              error={errors.eventDate}
            />

            <Field
              label="Ticket price"
              name="ticketPrice"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.ticketPrice}
              onChange={(input) => update('ticketPrice', input.target.value)}
              error={errors.ticketPrice}
              placeholder="99.50"
            />

            <Field
              label="Seats available"
              name="seatsAvailable"
              type="number"
              min={editing ? '0' : '1'}
              step="1"
              inputMode="numeric"
              value={form.seatsAvailable}
              onChange={(input) => update('seatsAvailable', input.target.value)}
              error={errors.seatsAvailable}
              hint={editing ? 'Inventory already sold is included.' : undefined}
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-line/70 pt-5 sm:flex-row-reverse">
            <Button type="submit" size="lg" loading={saving} className="sm:min-w-40">
              {editing ? 'Save changes' : 'Create event'}
            </Button>
            <Button type="button" variant="secondary" size="lg" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function validate(form: FormState, editing: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  const code = form.eventCode.trim().toUpperCase();

  if (code.length < 3) {
    errors.eventCode = 'Event code must be at least 3 characters';
  } else if (!CODE_PATTERN.test(code)) {
    errors.eventCode = 'Use letters, numbers and hyphens only';
  }

  if (!form.name.trim()) errors.name = 'Name is required';
  if (!form.venue.trim()) errors.venue = 'Venue is required';

  const date = form.eventDate ? new Date(form.eventDate) : null;
  if (!date || Number.isNaN(date.getTime())) {
    errors.eventDate = 'Choose a date and time';
  } else if (date.getTime() <= Date.now()) {
    errors.eventDate = 'Event date must be in the future';
  }

  if (form.ticketPrice.trim() === '' || Number.isNaN(Number(form.ticketPrice))) {
    errors.ticketPrice = 'Enter a ticket price';
  } else if (Number(form.ticketPrice) < 0) {
    errors.ticketPrice = 'Ticket price cannot be negative';
  }

  const seats = Number(form.seatsAvailable);
  if (form.seatsAvailable.trim() === '' || !Number.isInteger(seats)) {
    errors.seatsAvailable = 'Enter a whole number of seats';
  } else if (editing && seats < 0) {
    errors.seatsAvailable = 'Seats cannot be negative';
  } else if (!editing && seats < 1) {
    errors.seatsAvailable = 'There must be at least 1 seat';
  }

  return errors;
}
