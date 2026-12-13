import { describe, expect, it } from 'vitest';
import { buildEventQuery, hasActiveFilters } from './query';

describe('buildEventQuery', () => {
  it('always carries pagination with sensible defaults', () => {
    const query = new URLSearchParams(buildEventQuery({}));

    expect(query.get('page')).toBe('1');
    expect(query.get('limit')).toBe('12');
    expect(query.get('q')).toBeNull();
    expect(query.get('category')).toBeNull();
  });

  it('trims the search text and keeps the category', () => {
    const query = new URLSearchParams(
      buildEventQuery({ q: '  winter gala  ', category: 'CONCERT', page: 2, limit: 6 }),
    );

    expect(query.get('q')).toBe('winter gala');
    expect(query.get('category')).toBe('CONCERT');
    expect(query.get('page')).toBe('2');
    expect(query.get('limit')).toBe('6');
  });

  it('drops the ALL category so it never reaches the API', () => {
    const query = new URLSearchParams(buildEventQuery({ category: 'ALL' }));

    expect(query.has('category')).toBe(false);
  });

  it('expands a date range to whole days so a late event is included', () => {
    const query = new URLSearchParams(buildEventQuery({ from: '2027-01-01', to: '2027-01-31' }));

    expect(query.get('from')).toBe('2027-01-01T00:00:00.000Z');
    expect(query.get('to')).toBe('2027-01-31T23:59:59.999Z');
  });

  it('forwards price bounds and ignores blank ones', () => {
    const query = new URLSearchParams(
      buildEventQuery({ minPrice: '20', maxPrice: '', q: '   ' }),
    );

    expect(query.get('minPrice')).toBe('20');
    expect(query.has('maxPrice')).toBe(false);
    expect(query.has('q')).toBe(false);
  });
});

describe('hasActiveFilters', () => {
  it('is false for a pristine filter set', () => {
    expect(hasActiveFilters({ category: 'ALL' })).toBe(false);
    expect(hasActiveFilters({ q: '   ' })).toBe(false);
  });

  it('is true as soon as one filter carries a value', () => {
    expect(hasActiveFilters({ category: 'SPORTS' })).toBe(true);
    expect(hasActiveFilters({ q: 'gala' })).toBe(true);
    expect(hasActiveFilters({ minPrice: '0' })).toBe(true);
    expect(hasActiveFilters({ to: '2027-02-01' })).toBe(true);
  });
});
