import { useEffect, useRef } from 'react';
import { Download, FileText, X } from 'lucide-react';
import type { MediaAttachment } from '../../types/crm';

interface MediaPreviewDialogProps {
  attachment: MediaAttachment | null;
  onClose: () => void;
}

export function MediaPreviewDialog({ attachment, onClose }: MediaPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (attachment && !dialog.open) {
      dialog.showModal();
    } else if (!attachment && dialog.open) {
      dialog.close();
    }
  }, [attachment]);

  const handleClose = () => {
    dialogRef.current?.close();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="media-preview-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          handleClose();
        }
      }}
      className="m-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      {attachment && (
        <div className="flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="min-w-0">
              <h1
                id="media-preview-title"
                className="truncate text-sm font-semibold text-slate-900"
              >
                {attachment.name}
              </h1>
              <p className="text-xs text-slate-500">
                {attachment.type.toUpperCase()} • {attachment.size}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {attachment.url && (
                <a
                  href={attachment.url}
                  download={attachment.name}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              )}
              <button
                type="button"
                onClick={handleClose}
                autoFocus
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex max-h-[75vh] min-h-[300px] items-center justify-center overflow-auto bg-slate-950/95 p-4">
            {attachment.type === 'image' && (
              <img
                src={attachment.url}
                alt={attachment.name}
                className="max-h-[68vh] w-auto rounded-lg object-contain"
              />
            )}

            {attachment.type === 'video' && (
              <video
                src={attachment.url}
                controls
                autoPlay
                className="max-h-[68vh] w-full rounded-lg"
              />
            )}

            {attachment.type === 'pdf' &&
              (attachment.url ? (
                <iframe
                  src={attachment.url}
                  title={attachment.name}
                  className="h-[68vh] w-full rounded-lg bg-white"
                />
              ) : (
                <div className="flex max-w-md flex-col items-center rounded-xl bg-white p-8 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                    <FileText className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{attachment.name}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Sample brochure PDF ({attachment.size}). Upload any real PDF from your device
                    using the attachment button to preview it live here.
                  </p>
                </div>
              ))}
          </div>
        </div>
      )}
    </dialog>
  );
}
