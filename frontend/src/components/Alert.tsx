import type { ReactNode } from 'react';

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'info';
  children: ReactNode;
}) {
  const style =
    tone === 'error'
      ? 'border-danger-600/25 bg-danger-100 text-danger-600'
      : 'border-brand-500/25 bg-brand-50 text-brand-700';

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm ${style}`}
    >
      {children}
    </div>
  );
}
