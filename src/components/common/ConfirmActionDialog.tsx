import { useEffect, useRef, useState } from 'react';
import { Loader2, UserMinus, X } from 'lucide-react';

interface ConfirmActionDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'warning' | 'danger' | 'primary';
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmActionDialog({
  open,
  title,
  description,
  confirmLabel,
  tone = 'warning',
  onConfirm,
  onCancel,
}: ConfirmActionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);

  const handleConfirmClick = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const iconClass =
    tone === 'danger'
      ? 'bg-rose-50 text-rose-600'
      : tone === 'primary'
        ? 'bg-[#e7fce3] text-[#008069]'
        : 'bg-amber-50 text-amber-600';

  const confirmClass =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700'
      : tone === 'primary'
        ? 'bg-[#008069] hover:bg-[#075E54]'
        : 'bg-amber-600 hover:bg-amber-700';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-action-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[#e9edef] bg-white p-0 shadow-2xl"
    >
      {open && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${iconClass}`}
            >
              <UserMinus className="h-5 w-5" />
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close"
              className="rounded-lg p-1 text-[#667781] hover:bg-[#f0f2f5]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h1
            id="confirm-action-title"
            className="mt-3.5 text-base font-bold text-[#111b21]"
          >
            {title}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#667781]">
            {description}
          </p>

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              autoFocus
              disabled={busy}
              onClick={onCancel}
              className="rounded-xl bg-[#f0f2f5] px-4 py-2 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmClick}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-70 ${confirmClass}`}
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {busy ? 'Please wait...' : confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
