/** Local calendar day key "YYYY-MM-DD" (device time zone, at the moment of the call). */
export function toDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isDateKey(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/** Parse a day key into a local Date at 00:00. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

export function isTimeString(s: unknown): s is string {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

/** "HH:MM" -> minutes after midnight. */
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** Minutes awake per day. Handles a sleep time after midnight (e.g. wake 10:00, sleep 01:30). */
export function awakeMinutes(wake: string, sleep: string): number {
  const w = timeToMinutes(wake);
  const s = timeToMinutes(sleep);
  const diff = (s - w + 1440) % 1440;
  return diff === 0 ? 1440 : diff;
}

/** Is the given moment inside the waking window? */
export function isAwakeAt(d: Date, wake: string, sleep: string): boolean {
  const w = timeToMinutes(wake);
  const len = awakeMinutes(wake, sleep);
  const since = (minutesOfDay(d) - w + 1440) % 1440;
  return since < len;
}

/** Start (epoch ms) of the waking window containing `now`, or null when asleep. */
export function currentWakeStart(now: Date, wake: string, sleep: string): number | null {
  if (!isAwakeAt(now, wake, sleep)) return null;
  const w = timeToMinutes(wake);
  const since = (minutesOfDay(now) - w + 1440) % 1440;
  const start = new Date(now);
  start.setSeconds(0, 0);
  start.setMinutes(start.getMinutes() - since);
  return start.getTime();
}

/** Next moment (epoch ms) the clock reaches the wake time, strictly after `now`. */
export function nextWakeTime(now: Date, wake: string): number {
  const w = timeToMinutes(wake);
  const d = new Date(now);
  d.setHours(Math.floor(w / 60), w % 60, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/**
 * Fraction (0..1) of today's waking hours that have passed. Used to judge
 * whether progress is "on track" for the time of day.
 */
export function dayProgressFraction(now: Date, wake: string, sleep: string): number {
  const start = currentWakeStart(now, wake, sleep);
  if (start === null) {
    // Asleep: before the wake time the day hasn't started; after it, the day is over.
    return minutesOfDay(now) < timeToMinutes(wake) ? 0 : 1;
  }
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  // Late-night hours after midnight belong to a new calendar day with fresh totals.
  if (start < midnight.getTime()) return 0;
  return Math.min(1, (now.getTime() - start) / 60000 / awakeMinutes(wake, sleep));
}

export function formatClock(ms: number, lang: 'en' | 'ar'): string {
  return new Date(ms).toLocaleTimeString(lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

export function formatDay(key: string, lang: 'en' | 'ar'): string {
  return fromDateKey(key).toLocaleDateString(lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
