import { useEffect, useRef } from 'react';

/**
 * While a sheet/dialog is open, Android's back gesture closes it instead of
 * leaving the page. Returns a close function that keeps history in sync.
 */
export function useBackClose(open: boolean, onClose: () => void): () => void {
  const pushed = useRef(false);
  const cb = useRef(onClose);
  cb.current = onClose;

  useEffect(() => {
    if (!open) return;
    window.history.pushState({ ...window.history.state, overlay: true }, '');
    pushed.current = true;
    const onPop = () => {
      pushed.current = false;
      cb.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (pushed.current) {
        pushed.current = false;
        window.history.back();
      }
    };
  }, [open]);

  return () => cb.current();
}
