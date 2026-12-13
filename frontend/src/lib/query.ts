import type { EventCategory } from '@/types/api';

export interface EventQueryFilters {
  q?: string;
  category?: EventCategory | 'ALL';
  /** `YYYY-MM-DD` from a date input. */
  from?: string;
  /** `YYYY-MM-DD` from a date input. */
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  page?: number;
  limit?: number;
}

/** The filter state the UI works with; all fields are strings for inputs. */
export interface Filters {
  q: string;
  category: EventCategory | 'ALL';
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}

export const EMPTY_FILTERS: Filters = {
  q: '',
  category: 'ALL',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

/**
 * Builds the query string for the listing/search endpoints.
 *
 * Date inputs give a calendar day, not an instant: `from` starts at 00:00:00
 * and `to` covers the whole day (23:59:59.999) so an evening event on the
 * chosen last day is not silently excluded.
 */
export function buildEventQuery(filters: EventQueryFilters): string {
  const params = new URLSearchParams();

  const q = filters.q?.trim();
  if (q) params.set('q', q);

  if (filters.category && filters.category !== 'ALL') {
    params.set('category', filters.category);
  }

  if (filters.from) params.set('from', `${filters.from}T00:00:00.000Z`);
  if (filters.to) params.set('to', `${filters.to}T23:59:59.999Z`);

  if (filters.minPrice) params.set('minPrice', filters.minPrice);
  if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);

  params.set('page', String(filters.page ?? 1));
  params.set('limit', String(filters.limit ?? 12));

  return params.toString();
}

export function hasActiveFilters(filters: EventQueryFilters): boolean {
  return Boolean(
    filters.q?.trim() ||
      (filters.category && filters.category !== 'ALL') ||
      filters.from ||
      filters.to ||
      filters.minPrice ||
      filters.maxPrice,
  );
}
