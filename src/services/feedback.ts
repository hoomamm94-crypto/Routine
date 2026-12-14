import type { DayTotals } from './nutrition';
import type { Targets } from '../types';

export type FeedbackKey =
  | 'allReached'
  | 'waterLow'
  | 'vegLow'
  | 'fiberLow'
  | 'fiberIdea'
  | 'fiberJump'
  | 'fiberWater'
  | 'waterReached'
  | 'vegReached'
  | 'fiberReached'
  | 'onTrack'
  | 'startDay';

export interface FeedbackInput {
  totals: DayTotals;
  targets: Targets;
  /** 0..1 share of the waking day already passed. */
  dayFraction: number;
  /** Average daily fiber over recent days that have food entries, or null. */
  recentFiberAvg: number | null;
  fiberRestricted: boolean;
}

/** Shortfall tolerance: "low" means clearly behind the pace expected by this time. */
const BEHIND = 0.2;

/**
 * Up to `max` short messages, most important first. Pure function.
 */
export function buildFeedback(i: FeedbackInput, max = 2): FeedbackKey[] {
  const { totals: t, targets: g } = i;
  const frac = (v: number, target: number) => (target > 0 ? v / target : 1);
  const w = frac(t.waterMl, g.waterMl);
  const v = frac(t.vegetablesG, g.vegetablesG);
  const f = frac(t.fiberG, g.fiberG);
  const expected = i.dayFraction;
  const out: FeedbackKey[] = [];

  if (w >= 1 && v >= 1 && f >= 1) return ['allReached'];

  // Sudden large jump in fiber vs recent days: advise going gradually.
  if (i.recentFiberAvg !== null && t.fiberG >= i.recentFiberAvg + 10 && t.fiberG > i.recentFiberAvg * 1.5) {
    out.push('fiberJump');
  }
  // Fiber needs fluid to help, not hinder, digestion.
  if (t.fiberG >= g.fiberG * 0.5 && w < expected - BEHIND) out.push('fiberWater');

  if (expected === 0 && t.waterMl === 0 && t.vegetablesG === 0 && t.fiberG === 0) {
    out.push('startDay');
  }
  if (w < 1 && w < expected - BEHIND) out.push('waterLow');
  if (v < 1 && v < expected - BEHIND) out.push('vegLow');
  if (!i.fiberRestricted && f < 1 && f < expected - BEHIND) {
    out.push('fiberLow');
    out.push('fiberIdea');
  }
  if (w >= 1) out.push('waterReached');
  if (v >= 1) out.push('vegReached');
  if (f >= 1) out.push('fiberReached');
  if (out.length === 0) out.push(expected === 0 ? 'startDay' : 'onTrack');

  return [...new Set(out)].slice(0, max);
}

/** Show the vegetable hint in the vegetable card when intake is behind pace. */
export function vegetablesLow(totals: DayTotals, targets: Targets, dayFraction: number): boolean {
  const v = targets.vegetablesG > 0 ? totals.vegetablesG / targets.vegetablesG : 1;
  return v < 1 && dayFraction >= 0.35 && v < dayFraction - BEHIND;
}
