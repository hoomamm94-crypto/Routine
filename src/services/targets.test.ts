import { describe, expect, it } from 'vitest';
import { calculateTargets, calculateWaterMl, effectiveTargets } from './targets';
import type { Profile } from '../types';

const base: Profile = {
  age: 30, weightKg: 60, sex: 'female', activity: 'low', climate: 'temperate',
  wakeTime: '07:00', sleepTime: '23:00', fluidLimitMl: null, fiberRestricted: false,
  customTargets: {}, createdAt: 1e12, updatedAt: 1e12,
};

describe('targets', () => {
  it('uses reference values for a 30-year-old woman', () => {
    expect(calculateTargets(base)).toEqual({ waterMl: 1600, vegetablesG: 300, fiberG: 25 });
  });
  it('uses reference values for men and older adults', () => {
    expect(calculateTargets({ ...base, sex: 'male', weightKg: 70 })).toEqual({ waterMl: 2000, vegetablesG: 375, fiberG: 38 });
    expect(calculateTargets({ ...base, sex: 'male', weightKg: 70, age: 60 }).fiberG).toBe(30);
    expect(calculateTargets({ ...base, age: 55 }).fiberG).toBe(21);
  });
  it('does not let weight alone drive water (capped effect)', () => {
    const light = calculateWaterMl({ ...base, weightKg: 40 });
    const heavy = calculateWaterMl({ ...base, weightKg: 150 });
    expect(heavy - light).toBeLessThanOrEqual(800);
    // A pure 35 ml/kg rule would give 1400 vs 5250 ml.
    expect(heavy).toBeLessThan(2500);
  });
  it('adds water for activity and climate', () => {
    expect(calculateWaterMl({ ...base, activity: 'high', climate: 'hot' })).toBe(1600 + 700 + 500);
    expect(calculateWaterMl({ ...base, activity: 'moderate', climate: 'warm' })).toBe(1600 + 350 + 250);
  });
  it('respects a doctor-advised fluid limit, even over custom targets', () => {
    expect(calculateWaterMl({ ...base, activity: 'high', fluidLimitMl: 1500 })).toBe(1500);
    expect(effectiveTargets({ ...base, fluidLimitMl: 1200, customTargets: { waterMl: 3000 } }).waterMl).toBe(1200);
  });
  it('applies manual targets over calculated ones', () => {
    expect(effectiveTargets({ ...base, customTargets: { fiberG: 18 } })).toEqual({ waterMl: 1600, vegetablesG: 300, fiberG: 18 });
  });
  it('rounds water to 50 ml', () => {
    expect(calculateWaterMl({ ...base, weightKg: 63 }) % 50).toBe(0);
  });
});
