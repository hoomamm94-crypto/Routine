import { useToast } from '../hooks/useToast';

export function ToastView() {
  const { toast, hide } = useToast();
  if (!toast) return null;
  return (
    <div className="toast" role="status" aria-live="polite" key={toast.id}>
      <span>{toast.text}</span>
      {toast.onAction && (
        <button type="button" className="toast__action" onClick={() => { toast.onAction?.(); hide(); }}>
          {toast.actionLabel}
        </button>
      )}
    </div>
  );
}
