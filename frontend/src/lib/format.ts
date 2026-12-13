import type { EventCategory } from '@/types/api';

const currency = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

export function formatPrice(value: number): string {
  return currency.format(value);
}

export interface EventDateParts {
  weekday: string;
  day: string;
  month: string;
  time: string;
  full: string;
}

export function formatEventDate(iso: string): EventDateParts {
  const date = new Date(iso);

  return {
    weekday: date.toLocaleDateString(undefined, { weekday: 'short' }),
    day: date.toLocaleDateString(undefined, { day: '2-digit' }),
    month: date.toLocaleDateString(undefined, { month: 'short' }),
    time: date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
    full: date.toLocaleDateString(undefined, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
  };
}

export function seatsLabel(seats: number): string {
  if (seats === 0) return 'Sold out';
  if (seats === 1) return '1 seat left';
  return `${seats} seats left`;
}

/** "13 Dec 2026, 10:00" style for timestamps such as a booking date. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'OTHER',
];

export const CATEGORY_LABEL: Record<EventCategory, string> = {
  CONCERT: 'Concert',
  CONFERENCE: 'Conference',
  SPORTS: 'Sports',
  THEATRE: 'Theatre',
  OTHER: 'Other',
};

export const CATEGORY_STYLE: Record<EventCategory, string> = {
  CONCERT: 'bg-brand-50 text-brand-700',
  CONFERENCE: 'bg-[#e6f0ff] text-[#1f4f9e]',
  SPORTS: 'bg-success-100 text-success-600',
  THEATRE: 'bg-coral-100 text-coral-600',
  OTHER: 'bg-[#f0ece4] text-ink-soft',
};
