export type Lang = 'en' | 'ar';
export type Sex = 'female' | 'male' | 'unspecified';
export type Activity = 'low' | 'moderate' | 'high';
export type Climate = 'temperate' | 'warm' | 'hot';

export interface Targets {
  /** Drinking water (beverages), millilitres per day. */
  waterMl: number;
  /** Vegetables, grams per day. */
  vegetablesG: number;
  /** Dietary fiber, grams per day. */
  fiberG: number;
}

export interface Profile {
  age: number;
  weightKg: number;
  sex: Sex;
  activity: Activity;
  climate: Climate;
  /** "HH:MM", 24h local time. */
  wakeTime: string;
  sleepTime: string;
  /** Maximum daily fluid advised by a doctor, if any. Caps the water target. */
  fluidLimitMl: number | null;
  /** A doctor advised limiting fiber: no "eat more fiber" nudges. */
  fiberRestricted: boolean;
  /** Targets the user typed in. They replace the calculated values. */
  customTargets: Partial<Targets>;
  createdAt: number;
  updatedAt: number;
}

export interface ReminderSettings {
  enabled: boolean;
  intervalMode: 'auto' | 'custom';
  customIntervalMin: number;
  /** Epoch ms. No reminders before this time. */
  snoozeUntil: number | null;
  /** Epoch ms of the last reminder shown. */
  lastReminderAt: number | null;
}

export interface Settings {
  language: Lang;
  reminders: ReminderSettings;
}

export interface WaterEntry {
  id: string;
  /** Local calendar day "YYYY-MM-DD". */
  date: string;
  ml: number;
  /** Epoch ms. */
  at: number;
}

/**
 * One shared food entry. A vegetable entry counts toward vegetable grams AND
 * its fiber counts toward fiber — it is stored once, so nothing is counted twice.
 */
export interface FoodEntry {
  id: string;
  date: string;
  /** Id in the built-in food list, or null for a custom food. */
  foodId: string | null;
  /** Name typed by the user (custom foods) or English name snapshot. */
  name: string;
  grams: number;
  fiberG: number;
  isVegetable: boolean;
  at: number;
}

/** Targets that applied on a given day, so history keeps its meaning after target changes. */
export interface DayRecord {
  date: string;
  targets: Targets;
}

export interface BackupFile {
  app: 'routine';
  schemaVersion: 1;
  exportedAt: string;
  profile: Profile | null;
  settings: Settings | null;
  water: WaterEntry[];
  food: FoodEntry[];
  days: DayRecord[];
}
