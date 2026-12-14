import type { ReactNode } from 'react';
import { useBackClose } from '../hooks/useBackClose';

interface Props {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  extra?: ReactNode;
}

export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel, danger, onConfirm, onCancel, extra }: Props) {
  const close = useBackClose(open, onCancel);
  if (!open) return null;
  return (
    <div className="overlay overlay--center" onClick={close}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="dlg-title">{title}</h2>
        <div className="dialog__body">{children}</div>
        {extra}
        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={close}>{cancelLabel}</button>
          <button type="button" className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
