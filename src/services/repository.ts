import * as db from '../database/db';
import type { BackupFile, DayRecord, FoodEntry, Lang, Profile, Settings, Targets, WaterEntry } from '../types';
import { addDays, toDateKey, uid } from '../utils/date';
import { computeTotals, type DayTotals } from './nutrition';

export function defaultSettings(): Settings {
  const lang: Lang =
    typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  return {
    language: lang,
    reminders: {
      enabled: false,
      intervalMode: 'auto',
      customIntervalMin: 90,
      snoozeUntil: null,
      lastReminderAt: null,
    },
  };
}

export async function loadProfile(): Promise<Profile | null> {
  return (await db.kvGet<Profile>('profile')) ?? null;
}

export async function saveProfile(p: Profile): Promise<void> {
  await db.kvSet('profile', p);
}

export async function loadSettings(): Promise<Settings> {
  const s = await db.kvGet<Settings>('settings');
  const d = defaultSettings();
  return s ? { ...d, ...s, reminders: { ...d.reminders, ...s.reminders } } : d;
}

export async function saveSettings(s: Settings): Promise<void> {
  await db.kvSet('settings', s);
}

/** Remember which targets applied on that day (first write wins). */
async function ensureDay(date: string, targets: Targets): Promise<void> {
  await db.putIfAbsent<DayRecord>('days', date, { date, targets });
}

/** Today's targets changed: update today's record so history reflects the new goal. */
export async function setDayTargets(date: string, targets: Targets): Promise<void> {
  await db.put<DayRecord>('days', { date, targets });
}

export async function addWater(ml: number, targets: Targets, now = new Date()): Promise<WaterEntry> {
  const entry: WaterEntry = { id: uid(), date: toDateKey(now), ml: Math.round(ml), at: now.getTime() };
  await ensureDay(entry.date, targets);
  await db.put('water', entry);
  return entry;
}

export async function deleteWater(id: string): Promise<void> {
  await db.remove('water', id);
}

export async function addFood(
  input: Omit<FoodEntry, 'id' | 'date' | 'at'>,
  targets: Targets,
  now = new Date(),
): Promise<FoodEntry> {
  const entry: FoodEntry = { ...input, id: uid(), date: toDateKey(now), at: now.getTime() };
  await ensureDay(entry.date, targets);
  await db.put('food', entry);
  return entry;
}

export async function deleteFood(id: string): Promise<void> {
  await db.remove('food', id);
}

export async function loadDay(date: string): Promise<{ water: WaterEntry[]; food: FoodEntry[] }> {
  const [water, food] = await Promise.all([
    db.getByDate<WaterEntry>('water', date),
    db.getByDate<FoodEntry>('food', date),
  ]);
  water.sort((a, b) => a.at - b.at);
  food.sort((a, b) => a.at - b.at);
  return { water, food };
}

export interface HistoryDay {
  date: string;
  totals: DayTotals;
  targets: Targets | null;
}

/** Days that have any record, newest first (excluding `before` and later). */
export async function loadHistory(before: string, limit = 60): Promise<HistoryDay[]> {
  const from = addDays(before, -limit);
  const to = addDays(before, -1);
  const [water, food, days] = await Promise.all([
    db.getByDateRange<WaterEntry>('water', from, to),
    db.getByDateRange<FoodEntry>('food', from, to),
    db.getAll<DayRecord>('days'),
  ]);
  const dates = new Set<string>([...water.map((w) => w.date), ...food.map((f) => f.date)]);
  const targetsByDate = new Map(days.map((d) => [d.date, d.targets]));
  return [...dates]
    .sort()
    .reverse()
    .map((date) => ({
      date,
      totals: computeTotals(
        water.filter((w) => w.date === date),
        food.filter((f) => f.date === date),
      ),
      targets: targetsByDate.get(date) ?? null,
    }));
}

/** Average fiber of recent days that have food logged (for the "go gradually" hint). */
export async function recentFiberAverage(today: string, days = 7): Promise<number | null> {
  const food = await db.getByDateRange<FoodEntry>('food', addDays(today, -days), addDays(today, -1));
  if (food.length === 0) return null;
  const byDay = new Map<string, number>();
  for (const f of food) byDay.set(f.date, (byDay.get(f.date) ?? 0) + f.fiberG);
  const values = [...byDay.values()];
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export async function exportAll(): Promise<BackupFile> {
  const [profile, settings, water, food, days] = await Promise.all([
    db.kvGet<Profile>('profile'),
    db.kvGet<Settings>('settings'),
    db.getAll<WaterEntry>('water'),
    db.getAll<FoodEntry>('food'),
    db.getAll<DayRecord>('days'),
  ]);
  return {
    app: 'routine',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profile: profile ?? null,
    settings: settings ?? null,
    water,
    food,
    days,
  };
}

/** Replace ALL local data with a validated backup, atomically. */
export async function importAll(b: BackupFile): Promise<void> {
  const kv: Record<string, unknown> = {};
  if (b.profile) kv.profile = b.profile;
  if (b.settings) kv.settings = b.settings;
  await db.replaceAll({ kv, water: b.water, food: b.food, days: b.days });
}
