import type { BackupFile, DayRecord, FoodEntry, Profile, Settings, Targets, WaterEntry } from '../types';
import { isDateKey, isTimeString } from '../utils/date';

/**
 * Strict validation of an imported backup. Anything unexpected is rejected
 * BEFORE the database is touched. Returns a clean copy with only known fields.
 */
export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const str = (v: unknown, maxLen: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= maxLen;
const MAX_ENTRIES = 200_000;
// Plausible epoch range: 2000-01-01 .. 2200-01-01
const TS_MIN = 946684800000;
const TS_MAX = 7258118400000;

function fail(msg: string): never {
  throw new BackupError(msg);
}

function targets(v: unknown, where: string, partial: boolean): Partial<Targets> {
  if (!isObj(v)) fail(`${where}: targets missing`);
  const out: Partial<Targets> = {};
  const check = (k: keyof Targets, min: number, max: number) => {
    const x = v[k];
    if (x === undefined && partial) return;
    if (!num(x, min, max)) fail(`${where}: invalid ${k}`);
    out[k] = x;
  };
  check('waterMl', 100, 10000);
  check('vegetablesG', 1, 5000);
  check('fiberG', 1, 200);
  return out;
}

function profile(v: unknown): Profile | null {
  if (v === null) return null;
  if (!isObj(v)) fail('profile: not an object');
  if (!num(v.age, 1, 130)) fail('profile: invalid age');
  if (!num(v.weightKg, 10, 500)) fail('profile: invalid weight');
  if (!['female', 'male', 'unspecified'].includes(v.sex as string)) fail('profile: invalid sex');
  if (!['low', 'moderate', 'high'].includes(v.activity as string)) fail('profile: invalid activity');
  if (!['temperate', 'warm', 'hot'].includes(v.climate as string)) fail('profile: invalid climate');
  if (!isTimeString(v.wakeTime) || !isTimeString(v.sleepTime)) fail('profile: invalid times');
  if (v.fluidLimitMl !== null && !num(v.fluidLimitMl, 100, 10000)) fail('profile: invalid fluid limit');
  if (typeof v.fiberRestricted !== 'boolean') fail('profile: invalid fiberRestricted');
  if (!num(v.createdAt, TS_MIN, TS_MAX) || !num(v.updatedAt, TS_MIN, TS_MAX)) fail('profile: invalid timestamps');
  return {
    age: v.age,
    weightKg: v.weightKg,
    sex: v.sex as Profile['sex'],
    activity: v.activity as Profile['activity'],
    climate: v.climate as Profile['climate'],
    wakeTime: v.wakeTime,
    sleepTime: v.sleepTime,
    fluidLimitMl: v.fluidLimitMl as number | null,
    fiberRestricted: v.fiberRestricted,
    customTargets: targets(v.customTargets ?? {}, 'profile.customTargets', true),
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

function settings(v: unknown): Settings | null {
  if (v === null) return null;
  if (!isObj(v)) fail('settings: not an object');
  if (v.language !== 'en' && v.language !== 'ar') fail('settings: invalid language');
  const r = v.reminders;
  if (!isObj(r)) fail('settings: reminders missing');
  if (typeof r.enabled !== 'boolean') fail('settings: invalid reminders.enabled');
  if (r.intervalMode !== 'auto' && r.intervalMode !== 'custom') fail('settings: invalid interval mode');
  if (!num(r.customIntervalMin, 15, 240)) fail('settings: invalid interval');
  const tsOrNull = (x: unknown) => x === null || num(x, TS_MIN, TS_MAX);
  if (!tsOrNull(r.snoozeUntil) || !tsOrNull(r.lastReminderAt)) fail('settings: invalid reminder times');
  return {
    language: v.language,
    reminders: {
      enabled: r.enabled,
      intervalMode: r.intervalMode,
      customIntervalMin: r.customIntervalMin,
      snoozeUntil: r.snoozeUntil as number | null,
      lastReminderAt: r.lastReminderAt as number | null,
    },
  };
}

function list<T>(v: unknown, name: string, item: (x: unknown, i: number) => T): T[] {
  if (!Array.isArray(v)) fail(`${name}: not a list`);
  if (v.length > MAX_ENTRIES) fail(`${name}: too many entries`);
  const ids = new Set<string>();
  return v.map((x, i) => {
    const out = item(x, i);
    const key = (out as { id?: string; date: string }).id ?? (out as { date: string }).date;
    if (ids.has(key)) fail(`${name}[${i}]: duplicate`);
    ids.add(key);
    return out;
  });
}

function water(x: unknown, i: number): WaterEntry {
  if (!isObj(x)) fail(`water[${i}]: not an object`);
  if (!str(x.id, 100)) fail(`water[${i}]: invalid id`);
  if (!isDateKey(x.date)) fail(`water[${i}]: invalid date`);
  if (!num(x.ml, 1, 10000)) fail(`water[${i}]: invalid amount`);
  if (!num(x.at, TS_MIN, TS_MAX)) fail(`water[${i}]: invalid time`);
  return { id: x.id, date: x.date, ml: x.ml, at: x.at };
}

function food(x: unknown, i: number): FoodEntry {
  if (!isObj(x)) fail(`food[${i}]: not an object`);
  if (!str(x.id, 100)) fail(`food[${i}]: invalid id`);
  if (!isDateKey(x.date)) fail(`food[${i}]: invalid date`);
  if (x.foodId !== null && !str(x.foodId, 100)) fail(`food[${i}]: invalid foodId`);
  if (!str(x.name, 200)) fail(`food[${i}]: invalid name`);
  if (!num(x.grams, 0, 10000)) fail(`food[${i}]: invalid grams`);
  if (!num(x.fiberG, 0, 500)) fail(`food[${i}]: invalid fiber`);
  if (typeof x.isVegetable !== 'boolean') fail(`food[${i}]: invalid isVegetable`);
  if (!num(x.at, TS_MIN, TS_MAX)) fail(`food[${i}]: invalid time`);
  return {
    id: x.id, date: x.date, foodId: x.foodId as string | null, name: x.name,
    grams: x.grams, fiberG: x.fiberG, isVegetable: x.isVegetable, at: x.at,
  };
}

function day(x: unknown, i: number): DayRecord {
  if (!isObj(x)) fail(`days[${i}]: not an object`);
  if (!isDateKey(x.date)) fail(`days[${i}]: invalid date`);
  return { date: x.date, targets: targets(x.targets, `days[${i}]`, false) as Targets };
}

export function validateBackup(raw: unknown): BackupFile {
  if (!isObj(raw)) fail('Not a ROUTINE backup file');
  if (raw.app !== 'routine') fail('Not a ROUTINE backup file');
  if (raw.schemaVersion !== 1) fail('Unsupported backup version');
  if (typeof raw.exportedAt !== 'string') fail('Missing export date');
  return {
    app: 'routine',
    schemaVersion: 1,
    exportedAt: raw.exportedAt,
    profile: profile(raw.profile ?? null),
    settings: settings(raw.settings ?? null),
    water: list(raw.water, 'water', water),
    food: list(raw.food, 'food', food),
    days: list(raw.days, 'days', day),
  };
}

export function parseBackupText(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    fail('The file is not valid JSON');
  }
  return validateBackup(raw);
}
