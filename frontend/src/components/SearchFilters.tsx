import type { EventCategory } from '@/types/api';
import { CATEGORY_LABEL, EVENT_CATEGORIES } from '@/lib/format';
import type { Filters } from '@/lib/query';

interface SearchFiltersProps {
  value: Filters;
  onChange: (patch: Partial<Filters>) => void;
  onClear: () => void;
  active: boolean;
}

/** Search and filter bar. Every control maps to one API query parameter. */
export function SearchFilters({ value, onChange, onClear, active }: SearchFiltersProps) {
  return (
    <form
      role="search"
      aria-label="Filter events"
      className="rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <FilterLabel htmlFor="filter-q">Search</FilterLabel>
          <div className="relative">
            <SearchIcon />
            <input
              id="filter-q"
              type="search"
              value={value.q}
              onChange={(event) => onChange({ q: event.target.value })}
              placeholder="Event or venue"
              className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-[15px] placeholder:text-ink-mute/70 hover:border-ink/25 focus:border-brand-500"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <FilterLabel htmlFor="filter-category">Category</FilterLabel>
          <select
            id="filter-category"
            value={value.category}
            onChange={(event) =>
              onChange({ category: event.target.value as EventCategory | 'ALL' })
            }
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-[15px] hover:border-ink/25 focus:border-brand-500"
          >
            <option value="ALL">All categories</option>
            {(EVENT_CATEGORIES as readonly EventCategory[]).map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABEL[category]}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <FilterLabel htmlFor="filter-from">From</FilterLabel>
          <input
            id="filter-from"
            type="date"
            value={value.from}
            onChange={(event) => onChange({ from: event.target.value })}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm hover:border-ink/25 focus:border-brand-500"
          />
        </div>

        <div className="lg:col-span-2">
          <FilterLabel htmlFor="filter-to">To</FilterLabel>
          <input
            id="filter-to"
            type="date"
            value={value.to}
            onChange={(event) => onChange({ to: event.target.value })}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm hover:border-ink/25 focus:border-brand-500"
          />
        </div>

        <div className="lg:col-span-2">
          <FilterLabel htmlFor="filter-min-price">Min price</FilterLabel>
          <input
            id="filter-min-price"
            type="number"
            min="0"
            step="1"
            inputMode="decimal"
            value={value.minPrice}
            onChange={(event) => onChange({ minPrice: event.target.value })}
            placeholder="0"
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-[15px] placeholder:text-ink-mute/70 hover:border-ink/25 focus:border-brand-500"
          />
        </div>

        <div className="lg:col-span-2">
          <FilterLabel htmlFor="filter-max-price">Max price</FilterLabel>
          <input
            id="filter-max-price"
            type="number"
            min="0"
            step="1"
            inputMode="decimal"
            value={value.maxPrice}
            onChange={(event) => onChange({ maxPrice: event.target.value })}
            placeholder="Any"
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-[15px] placeholder:text-ink-mute/70 hover:border-ink/25 focus:border-brand-500"
          />
        </div>

        {active && (
          <div className="flex items-end lg:col-span-3">
            <button
              type="button"
              onClick={onClear}
              className="h-11 rounded-xl px-3 text-sm font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

function FilterLabel({ htmlFor, children }: { htmlFor: string; children: string }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.16em] text-ink-mute"
    >
      {children}
    </label>
  );
}

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute"
    >
      <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
