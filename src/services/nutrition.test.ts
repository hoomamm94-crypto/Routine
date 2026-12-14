import { describe, expect, it } from 'vitest';
import { allProgress, computeTotals, fiberFor, progress } from './nutrition';
import { FOODS, findFood } from '../data/foods';
import type { FoodEntry, WaterEntry } from '../types';

const w = (id: string, ml: number): WaterEntry => ({ id, date: '2026-12-14', ml, at: 1e12 });
const f = (id: string, grams: number, fiberG: number, isVegetable: boolean): FoodEntry =>
  ({ id, date: '2026-12-14', foodId: null, name: id, grams, fiberG, isVegetable, at: 1e12 });

describe('fiber calculation', () => {
  it('scales fiber by grams', () => {
    expect(fiberFor({ fiberPer100g: 7.9 }, 100)).toBe(7.9);
    expect(fiberFor({ fiberPer100g: 10.1 }, 40)).toBe(4);
    expect(fiberFor(findFood('chia')!, 24)).toBe(8.3);
  });
  it('food database contains the required foods with valid data', () => {
    for (const id of ['oats', 'apple', 'pear', 'lentils', 'black-beans', 'broccoli', 'carrot', 'chia', 'wholewheat-bread', 'brown-rice']) {
      expect(findFood(id), id).toBeDefined();
    }
    const ids = new Set<string>();
    for (const food of FOODS) {
      expect(ids.has(food.id)).toBe(false);
      ids.add(food.id);
      expect(food.fiberPer100g).toBeGreaterThan(0);
      expect(food.servingG).toBeGreaterThan(0);
      expect(food.ar.length).toBeGreaterThan(0);
      expect(food.isVegetable).toBe(food.category === 'vegetable');
    }
  });
});

describe('totals', () => {
  it('sums water entries', () => {
    expect(computeTotals([w('a', 250), w('b', 500)], []).waterMl).toBe(750);
  });
  it('counts a vegetable once toward vegetables and once toward fiber', () => {
    const t = computeTotals([], [f('broc', 160, 5.3, true), f('oats', 40, 4, false)]);
    expect(t.vegetablesG).toBe(160);
    expect(t.fiberG).toBe(9.3);
  });
  it('never double counts the same entry id', () => {
    const e = f('x', 80, 2.6, true);
    const t = computeTotals([w('a', 250), w('a', 250)], [e, e]);
    expect(t).toEqual({ waterMl: 250, vegetablesG: 80, fiberG: 2.6 });
  });
  it('computes progress and remaining', () => {
    expect(progress(1200, 2000)).toEqual({ value: 1200, target: 2000, remaining: 800, fraction: 0.6, reached: false });
    expect(progress(2100, 2000)).toMatchObject({ remaining: 0, fraction: 1, reached: true });
    const p = allProgress({ waterMl: 500, vegetablesG: 150, fiberG: 12.5 }, { waterMl: 2000, vegetablesG: 300, fiberG: 25 });
    expect([p.water.fraction, p.vegetables.fraction, p.fiber.fraction]).toEqual([0.25, 0.5, 0.5]);
  });
});
