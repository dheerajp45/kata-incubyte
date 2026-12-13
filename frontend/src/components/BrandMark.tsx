import { Link } from 'react-router-dom';

/** Ticket-stub monogram: the brand mark is also the page's home link. */
export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/"
      className="group inline-flex items-center gap-3 rounded-full text-current"
      aria-label="Tessera home"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 40 40"
        className="h-9 w-9 transition-transform group-hover:-rotate-6"
      >
        <rect x="1.5" y="8" width="37" height="24" rx="6" fill="currentColor" opacity="0.12" />
        <rect
          x="1.5"
          y="8"
          width="37"
          height="24"
          rx="6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path d="M13 8v24" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 4" />
        <path
          d="M20 15l3.2 6.6 6.8.9-5 4.9 1.2 6.9-6.2-3.4-6.2 3.4 1.2-6.9-5-4.9 6.8-.9z"
          fill="currentColor"
          opacity="0.85"
          transform="translate(1.5 1.5) scale(0.62)"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="font-display text-xl font-semibold tracking-tight">Tessera</span>
        {!compact && (
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] opacity-60">
            event tickets
          </span>
        )}
      </span>
    </Link>
  );
}
