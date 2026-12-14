import { awakeMinutes, currentWakeStart, isAwakeAt, nextWakeTime, timeToMinutes } from '../utils/date';
import type { ReminderSettings } from '../types';

/** A typical glass, used to spread the daily target over the waking day. */
export const GLASS_ML = 250;
export const MIN_INTERVAL = 30;
export const MAX_INTERVAL = 180;
/** No reminder in the first minutes after waking. */
const AFTER_WAKE_MIN = 30;
/** No reminder in the last minutes before sleep. */
const BEFORE_SLEEP_MIN = 30;

/** Suggested minutes between drinks: waking time / number of glasses, in 15-min steps. */
export function suggestedIntervalMin(wake: string, sleep: string, targetMl: number): number {
  const glasses = Math.max(1, Math.ceil(targetMl / GLASS_ML));
  const raw = awakeMinutes(wake, sleep) / glasses;
  const stepped = Math.round(raw / 15) * 15;
  return Math.max(MIN_INTERVAL, Math.min(MAX_INTERVAL, stepped));
}

export function intervalFor(r: ReminderSettings, wake: string, sleep: string, targetMl: number): number {
  if (r.intervalMode === 'custom') {
    return Math.max(15, Math.min(240, Math.round(r.customIntervalMin)));
  }
  return suggestedIntervalMin(wake, sleep, targetMl);
}

export interface ScheduleInput {
  now: number;
  wake: string;
  sleep: string;
  waterTodayMl: number;
  targetMl: number;
  lastDrinkAt: number | null;
  reminders: ReminderSettings;
}

/** Is `t` inside the window where reminders are allowed (awake, not too close to wake/sleep)? */
export function inReminderWindow(t: number, wake: string, sleep: string): boolean {
  const d = new Date(t);
  if (!isAwakeAt(d, wake, sleep)) return false;
  const start = currentWakeStart(d, wake, sleep)!;
  const since = (t - start) / 60000;
  const len = awakeMinutes(wake, sleep);
  return since >= AFTER_WAKE_MIN && since <= len - BEFORE_SLEEP_MIN;
}

/**
 * When the next water reminder is due (epoch ms), or null when no reminder
 * should be scheduled (disabled, or today's target already reached).
 * A result <= now means "due now".
 */
export function nextReminderAt(i: ScheduleInput): number | null {
  const r = i.reminders;
  if (!r.enabled) return null;
  if (i.waterTodayMl >= i.targetMl) return null; // target reached: stop for today
  const interval = intervalFor(r, i.wake, i.sleep, i.targetMl) * 60000;
  const now = new Date(i.now);

  const wakeStart = currentWakeStart(now, i.wake, i.sleep);
  let candidate: number;
  if (wakeStart === null) {
    candidate = nextWakeTime(now, i.wake) + AFTER_WAKE_MIN * 60000;
  } else {
    const anchor = Math.max(wakeStart + AFTER_WAKE_MIN * 60000 - interval, i.lastDrinkAt ?? 0, r.lastReminderAt ?? 0);
    candidate = anchor + interval;
  }
  // "Remind me in N minutes": the snooze time replaces the normal schedule,
  // unless a drink was logged after the reminder that was snoozed (then the
  // normal interval from that drink applies).
  const drankSinceReminder = r.lastReminderAt !== null && i.lastDrinkAt !== null && i.lastDrinkAt > r.lastReminderAt;
  const snoozed = !!r.snoozeUntil && !drankSinceReminder;
  if (snoozed) candidate = r.snoozeUntil!;

  if (!inReminderWindow(candidate, i.wake, i.sleep)) {
    // Too late today (or asleep): first slot after the next wake-up.
    candidate = nextWakeTime(new Date(Math.max(candidate, i.now)), i.wake) + AFTER_WAKE_MIN * 60000;
  }
  return candidate;
}

/** Reminder clock times over one day, used for the calendar export. "HH:MM" list. */
export function dailyReminderTimes(wake: string, sleep: string, intervalMin: number): string[] {
  const start = timeToMinutes(wake) + AFTER_WAKE_MIN;
  const len = awakeMinutes(wake, sleep) - AFTER_WAKE_MIN - BEFORE_SLEEP_MIN;
  const out: string[] = [];
  for (let m = 0; m <= len && out.length < 24; m += intervalMin) {
    const t = (start + m) % 1440;
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  }
  return out;
}
