import { useEffect, useRef } from 'react';
import { PauseCircle, PlayCircle, X } from 'lucide-react';

interface AvailabilityConfirmDialogProps {
  open: boolean;
  isCurrentlyOnline: boolean;
  subjectName?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AvailabilityConfirmDialog({
  open,
  isCurrentlyOnline,
  subjectName,
  onConfirm,
  onCancel,
}: AvailabilityConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const goingToPause = isCurrentlyOnline;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="availability-confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onCancel();
        }
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[#e9edef] bg-white p-0 shadow-2xl"
    >
      {open && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                goingToPause
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-[#e7fce3] text-[#008069]'
              }`}
            >
              {goingToPause ? (
                <PauseCircle className="h-6 w-6" />
              ) : (
                <PlayCircle className="h-6 w-6" />
              )}
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close confirmation"
              className="rounded-lg p-1 text-[#667781] transition hover:bg-[#f0f2f5] hover:text-[#111b21]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h1
            id="availability-confirm-title"
            className="mt-3.5 text-base font-bold text-[#111b21]"
          >
            {subjectName
              ? goingToPause
                ? `Pause ${subjectName}?`
                : `Activate ${subjectName}?`
              : goingToPause
                ? 'Pause Lead Assignment?'
                : 'Activate Lead Assignment?'}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#667781]">
            {subjectName
              ? goingToPause
                ? `${subjectName} will stop receiving new Round-Robin leads until reactivated.`
                : `${subjectName} will start receiving new Round-Robin leads again.`
              : goingToPause
                ? 'New WhatsApp leads will not be assigned to you via Round-Robin until you switch back to Active.'
                : 'You will start receiving new WhatsApp leads automatically via Round-Robin.'}
          </p>

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={onCancel}
              className="rounded-xl bg-[#f0f2f5] px-4 py-2 text-xs font-semibold text-[#111b21] transition hover:bg-[#e9edef]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white transition ${
                goingToPause
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-[#008069] hover:bg-[#075E54]'
              }`}
            >
              {goingToPause ? 'Yes, Pause' : 'Yes, Go Active'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
