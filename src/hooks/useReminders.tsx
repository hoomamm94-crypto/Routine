import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAppData } from './useAppData';
import { useI18n } from '../i18n/I18nContext';
import { nextReminderAt } from '../services/reminderSchedule';
import { showWaterNotification } from '../services/notifications';

interface Reminders {
  /** Epoch ms of the next reminder, or null if none today. */
  nextAt: number | null;
  /** In-app reminder currently shown. */
  active: boolean;
  snooze: (minutes: number) => Promise<void>;
  dismiss: () => void;
}

const Ctx = createContext<Reminders | null>(null);
const TICK_MS = 20_000;

/**
 * Local reminder engine. Runs while the app is open (or briefly in the
 * background): checks every 20 s whether a reminder is due, then shows an
 * in-app card and, if the app is hidden, a system notification.
 */
export function ReminderProvider({ children }: { children: ReactNode }) {
  const { profile, settings, targets, totals, water, updateReminders } = useAppData();
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  const [active, setActive] = useState(false);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, TICK_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  const lastDrinkAt = water.length ? water[water.length - 1].at : null;
  const nextAt = useMemo(() => {
    if (!profile || !targets) return null;
    return nextReminderAt({
      now,
      wake: profile.wakeTime,
      sleep: profile.sleepTime,
      waterTodayMl: totals.waterMl,
      targetMl: targets.waterMl,
      lastDrinkAt,
      reminders: settings.reminders,
    });
  }, [profile, targets, totals.waterMl, lastDrinkAt, settings.reminders, now]);

  // Fire when due.
  useEffect(() => {
    if (nextAt === null || nextAt > now || !targets) return;
    const left = Math.max(0, targets.waterMl - totals.waterMl);
    updateReminders({ lastReminderAt: now, snoozeUntil: null }).catch(() => {});
    setActive(true);
    if (document.visibilityState !== 'visible') {
      showWaterNotification(t('reminderTitle'), t('reminderBody', { left }), t('snoozeAction')).catch(() => {});
    } else if ('vibrate' in navigator) {
      navigator.vibrate?.(120);
    }
  }, [nextAt, now, targets, totals.waterMl, updateReminders, t]);

  // Drinking or reaching the target hides the card.
  useEffect(() => {
    if (lastDrinkAt && lastDrinkAt >= (settings.reminders.lastReminderAt ?? 0)) setActive(false);
  }, [lastDrinkAt, settings.reminders.lastReminderAt]);
  useEffect(() => {
    if (!settings.reminders.enabled) setActive(false);
  }, [settings.reminders.enabled]);

  const snooze = useCallback(
    async (minutes: number) => {
      setActive(false);
      await updateReminders({ snoozeUntil: Date.now() + minutes * 60000 });
    },
    [updateReminders],
  );
  const dismiss = useCallback(() => setActive(false), []);

  return <Ctx.Provider value={{ nextAt, active, snooze, dismiss }}>{children}</Ctx.Provider>;
}

export function useReminders(): Reminders {
  const c = useContext(Ctx);
  if (!c) throw new Error('useReminders outside provider');
  return c;
}
