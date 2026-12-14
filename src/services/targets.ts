import type { Profile, Targets } from '../types';

/**
 * Estimated daily targets. These are general population reference values,
 * NOT medical prescriptions.
 *
 * Water (drinks only):
 *   EFSA (2010) adequate intake for TOTAL water is 2.0 L/day (women) and
 *   2.5 L/day (men); roughly 20 % normally comes from food, so the drinking
 *   base is 1.6 L / 2.0 L. The base is then adjusted for body size (small
 *   effect, capped), activity level and climate — weight alone never decides.
 *   A doctor-advised fluid limit always caps the result.
 *
 * Fiber:
 *   US National Academies adequate intake (14 g per 1000 kcal):
 *   women 25 g (≤50 y) / 21 g (51+), men 38 g (≤50 y) / 30 g (51+),
 *   girls 14–18 y 26 g. EFSA's adult minimum is 25 g.
 *
 * Vegetables:
 *   WHO recommends ≥400 g of fruit AND vegetables per day; dietary guidelines
 *   suggest about 2–3.5 cups of vegetables. Expressed here in grams
 *   (80 g = one portion).
 */

export type ProfileInputs = Pick<
  Profile,
  'age' | 'weightKg' | 'sex' | 'activity' | 'climate' | 'fluidLimitMl'
>;

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

export function calculateWaterMl(p: ProfileInputs): number {
  const base = p.sex === 'female' ? 1600 : p.sex === 'male' ? 2000 : 1800;
  const refWeight = p.sex === 'female' ? 60 : p.sex === 'male' ? 70 : 65;
  // ~15 ml per kg away from the reference body weight, at most ±400 ml.
  const sizeAdj = Math.max(-400, Math.min(400, (p.weightKg - refWeight) * 15));
  const activityAdj = p.activity === 'high' ? 700 : p.activity === 'moderate' ? 350 : 0;
  const climateAdj = p.climate === 'hot' ? 500 : p.climate === 'warm' ? 250 : 0;
  let ml = roundTo(base + sizeAdj + activityAdj + climateAdj, 50);
  if (p.fluidLimitMl && p.fluidLimitMl > 0) ml = Math.min(ml, p.fluidLimitMl);
  return ml;
}

export function calculateFiberG(p: Pick<Profile, 'age' | 'sex'>): number {
  const older = p.age >= 51;
  if (p.sex === 'female') return p.age < 19 ? 26 : older ? 21 : 25;
  if (p.sex === 'male') return older ? 30 : 38;
  return older ? 25 : 30;
}

export function calculateVegetablesG(p: Pick<Profile, 'age' | 'sex'>): number {
  const older = p.age >= 51;
  if (p.sex === 'female') return older ? 250 : 300;
  if (p.sex === 'male') return older ? 300 : 375;
  return older ? 275 : 325;
}

export function calculateTargets(p: ProfileInputs): Targets {
  return {
    waterMl: calculateWaterMl(p),
    vegetablesG: calculateVegetablesG(p),
    fiberG: calculateFiberG(p),
  };
}

/** Calculated targets with the user's own values on top. A fluid limit still applies. */
export function effectiveTargets(p: Profile): Targets {
  const calc = calculateTargets(p);
  const t: Targets = { ...calc, ...stripInvalid(p.customTargets) };
  if (p.fluidLimitMl && p.fluidLimitMl > 0) t.waterMl = Math.min(t.waterMl, p.fluidLimitMl);
  return t;
}

function stripInvalid(c: Partial<Targets>): Partial<Targets> {
  const out: Partial<Targets> = {};
  for (const k of ['waterMl', 'vegetablesG', 'fiberG'] as const) {
    const v = c[k];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = v;
  }
  return out;
}

export const LIMITS = {
  age: [14, 110],
  weightKg: [30, 300],
  waterMl: [500, 6000],
  vegetablesG: [50, 1500],
  fiberG: [5, 80],
  fluidLimitMl: [300, 6000],
  waterEntryMl: [10, 3000],
  foodGrams: [1, 2000],
  fiberEntryG: [0, 100],
} as const;
