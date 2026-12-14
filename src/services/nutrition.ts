import type { FoodEntry, Targets, WaterEntry } from '../types';
import type { Food } from '../data/foods';

/** Fiber in grams for a given amount of a food, rounded to 0.1 g. */
export function fiberFor(food: Pick<Food, 'fiberPer100g'>, grams: number): number {
  return Math.round(((food.fiberPer100g * grams) / 100) * 10) / 10;
}

export interface DayTotals {
  waterMl: number;
  vegetablesG: number;
  fiberG: number;
}

/**
 * Totals are always derived from the stored entries (single source of truth).
 * Each food entry is counted exactly once: its grams go to vegetables only if
 * it is a vegetable, and its fiber always goes to fiber.
 */
export function computeTotals(water: WaterEntry[], food: FoodEntry[]): DayTotals {
  const seen = new Set<string>();
  let fiber = 0;
  let veg = 0;
  for (const f of food) {
    if (seen.has(f.id)) continue; // defensive: never count the same entry twice
    seen.add(f.id);
    fiber += f.fiberG;
    if (f.isVegetable) veg += f.grams;
  }
  const seenWater = new Set<string>();
  let ml = 0;
  for (const w of water) {
    if (seenWater.has(w.id)) continue;
    seenWater.add(w.id);
    ml += w.ml;
  }
  return { waterMl: ml, vegetablesG: Math.round(veg), fiberG: Math.round(fiber * 10) / 10 };
}

export interface Progress {
  value: number;
  target: number;
  remaining: number;
  /** 0..1, capped. */
  fraction: number;
  reached: boolean;
}

export function progress(value: number, target: number): Progress {
  const t = target > 0 ? target : 1;
  return {
    value,
    target,
    remaining: Math.max(0, Math.round((target - value) * 10) / 10),
    fraction: Math.max(0, Math.min(1, value / t)),
    reached: value >= target,
  };
}

export function allProgress(totals: DayTotals, targets: Targets) {
  return {
    water: progress(totals.waterMl, targets.waterMl),
    vegetables: progress(totals.vegetablesG, targets.vegetablesG),
    fiber: progress(totals.fiberG, targets.fiberG),
  };
}
