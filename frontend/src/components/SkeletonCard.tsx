/** Placeholder that mirrors the event card's shape to prevent layout shift. */
export function SkeletonCard() {
  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between">
        <div className="skeleton h-6 w-20 rounded-full" />
        <div className="skeleton h-10 w-12 rounded-lg" />
      </div>
      <div className="skeleton mt-5 h-6 w-3/4 rounded" />
      <div className="skeleton mt-3 h-4 w-1/2 rounded" />
      <div className="mt-6 flex items-end justify-between border-t border-line/70 pt-4">
        <div className="skeleton h-5 w-20 rounded" />
        <div className="skeleton h-6 w-24 rounded-full" />
      </div>
    </div>
  );
}
