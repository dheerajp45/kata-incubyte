import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/Button';
import { useFocusTrap } from '@/hooks/useFocusTrap';

export interface ConfirmDialogProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  busyLabel?: string;
  busy?: boolean;
  tone?: 'danger' | 'default';
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Small modal for decisions that cannot be undone. It deliberately does not
 * close on a backdrop click: a destructive choice should be explicit.
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Keep it',
  busyLabel = 'Cancelling…',
  busy = false,
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, onCancel);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-description"
        className="w-full max-w-sm animate-scale-in rounded-3xl border border-line bg-surface p-6 shadow-lift"
      >
        <h2 id="confirm-title" className="font-display text-2xl leading-tight">
          {title}
        </h2>
        <p id="confirm-description" className="mt-2 text-sm leading-relaxed text-ink-soft">
          {description}
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={busy}
            disabled={busy}
            className="w-full sm:flex-1"
          >
            {busy ? busyLabel : confirmLabel}
          </Button>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
