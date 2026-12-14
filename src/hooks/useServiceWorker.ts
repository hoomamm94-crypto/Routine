import { useCallback, useEffect, useState } from 'react';

/** Set when the user taps "Update": only then may a controller change reload the page. */
let updateRequested = false;

/**
 * Registers the service worker (production builds only) and reports when a
 * new version is waiting. Updating never touches IndexedDB data.
 */
export function useServiceWorker() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let refreshing = false;
    const onController = () => {
      // The first install also changes the controller (clients.claim); never reload for that.
      if (refreshing || !updateRequested) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onController);

    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        const track = (sw: ServiceWorker | null) => {
          if (!sw) return;
          sw.addEventListener('statechange', () => {
            if (sw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(sw);
          });
        };
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        track(reg.installing);
        reg.addEventListener('updatefound', () => track(reg.installing));
        // Check for a new version when the app is opened again (only if online).
        const check = () => {
          if (document.visibilityState === 'visible' && navigator.onLine) reg.update().catch(() => {});
        };
        document.addEventListener('visibilitychange', check);
      })
      .catch((e) => console.warn('Service worker registration failed', e));

    return () => navigator.serviceWorker.removeEventListener('controllerchange', onController);
  }, []);

  const applyUpdate = useCallback(() => {
    updateRequested = true;
    waiting?.postMessage({ type: 'SKIP_WAITING' });
  }, [waiting]);

  return { updateAvailable: !!waiting, applyUpdate };
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);
  return online;
}
