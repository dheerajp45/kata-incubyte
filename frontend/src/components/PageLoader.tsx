/** Neutral full-page loading state, announced politely. */
export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-[60vh] items-center justify-center px-6">
      <div className="flex items-center gap-3 rounded-full border border-line bg-surface px-5 py-3 shadow-card">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"
        />
        <span className="text-sm font-medium text-ink-soft">{label}…</span>
      </div>
    </div>
  );
}
