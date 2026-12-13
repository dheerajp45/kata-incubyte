import { useEffect } from 'react';

interface ToastProps {
  message: string;
  onDismiss: () => void;
}

/** Transient confirmation, announced politely, dismissed by time or by hand. */
export function Toast({ message, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 6000);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-6 z-40 mx-auto flex max-w-md animate-rise items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-ink px-4 py-3 text-sm text-paper shadow-lift sm:inset-x-auto sm:right-6 sm:mx-0"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="shrink-0 rounded-full p-1 text-paper/60 transition-colors hover:bg-paper/10 hover:text-paper"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
