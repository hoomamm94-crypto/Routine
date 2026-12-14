/**
 * Local notifications only. No push server is used and nothing leaves the device.
 *
 * Android limits (be honest): a web app cannot schedule an exact future
 * notification. Reminders are shown while ROUTINE is open or was recently
 * in the background. When installed, Chrome may also wake the app through
 * Periodic Background Sync — but Chrome decides how often (often only every
 * several hours, or never on battery saver), so it is a best-effort extra.
 */
export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
}

export function permission(): NotificationPermission | 'unsupported' {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

export async function requestPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.requestPermission();
}

export async function showWaterNotification(title: string, body: string, snoozeLabel: string): Promise<boolean> {
  if (permission() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.showNotification(title, {
        body,
        icon: './icons/icon-192.png',
        badge: './icons/badge-96.png',
        tag: 'routine-water',
        renotify: true,
        data: { kind: 'water' },
        actions: [{ action: 'snooze', title: snoozeLabel }],
      } as NotificationOptions);
      return true;
    }
    new Notification(title, { body, icon: './icons/icon-192.png', tag: 'routine-water' });
    return true;
  } catch {
    return false;
  }
}

type PeriodicSyncManager = { register(tag: string, o: { minInterval: number }): Promise<void>; unregister(tag: string): Promise<void> };

/** Best effort: ask Chrome to wake the installed app periodically. Silently ignored if unsupported. */
export async function setPeriodicReminder(enabled: boolean): Promise<'registered' | 'unsupported' | 'denied' | 'off'> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const ps = (reg as unknown as { periodicSync?: PeriodicSyncManager } | undefined)?.periodicSync;
    if (!ps) return 'unsupported';
    if (!enabled) {
      await ps.unregister('water-reminder');
      return 'off';
    }
    const status = await navigator.permissions
      .query({ name: 'periodic-background-sync' as PermissionName })
      .catch(() => null);
    if (status && status.state !== 'granted') return 'denied';
    await ps.register('water-reminder', { minInterval: 60 * 60 * 1000 });
    return 'registered';
  } catch {
    return 'unsupported';
  }
}
