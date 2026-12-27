import { useRef } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useEscapeKey, useFocusTrap, useLockBodyScroll } from '../hooks/useOverlay';
import { Portal } from './Portal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Keep it',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const cancel = () => {
    if (!busy) onCancel();
  };
  useLockBodyScroll(open);
  useFocusTrap(panelRef, open);
  useEscapeKey(cancel, open, true);

  if (!open) return null;

  return (
    <Portal>
      <div className="overlay-layer modal-layer confirm-layer">
        <div className="scrim scrim-strong" onClick={cancel} aria-hidden="true" />
        <div
          ref={panelRef}
          className="modal confirm-modal"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-message"
          tabIndex={-1}
        >
          <h2 id="confirm-title" className="confirm-title">
            {title}
          </h2>
          <p id="confirm-message" className="confirm-message">
            {message}
          </p>
          <div className="confirm-actions">
            <button type="button" className="btn btn-outline" onClick={cancel} disabled={busy} data-autofocus>
              {cancelLabel}
            </button>
            <button
              type="button"
              className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
              onClick={onConfirm}
              disabled={busy}
            >
              {busy ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : null}
              {busy ? 'Working…' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
