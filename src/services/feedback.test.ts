import { describe, expect, it } from 'vitest';
import { buildFeedback, vegetablesLow } from './feedback';

const targets = { waterMl: 2000, vegetablesG: 300, fiberG: 25 };
const fb = (totals: { waterMl: number; vegetablesG: number; fiberG: number }, dayFraction: number, extra = {}) =>
  buildFeedback({ totals, targets, dayFraction, recentFiberAvg: null, fiberRestricted: false, ...extra }, 5);

describe('feedback', () => {
  it('celebrates when everything is reached', () => {
    expect(fb({ waterMl: 2000, vegetablesG: 300, fiberG: 25 }, 0.9)).toEqual(['allReached']);
  });
  it('flags low intakes for the time of day', () => {
    const k = fb({ waterMl: 200, vegetablesG: 0, fiberG: 2 }, 0.7);
    expect(k).toEqual(expect.arrayContaining(['waterLow', 'vegLow', 'fiberLow', 'fiberIdea']));
  });
  it('does not nag early in the day', () => {
    expect(fb({ waterMl: 250, vegetablesG: 0, fiberG: 0 }, 0.1)).toEqual(['onTrack']);
    expect(fb({ waterMl: 0, vegetablesG: 0, fiberG: 0 }, 0)).toEqual(['startDay']);
  });
  it('warns about sudden fiber increases', () => {
    expect(fb({ waterMl: 1500, vegetablesG: 300, fiberG: 30 }, 0.7, { recentFiberAvg: 12 })[0]).toBe('fiberJump');
  });
  it('does not push fiber when a doctor restricted it', () => {
    expect(fb({ waterMl: 1500, vegetablesG: 250, fiberG: 2 }, 0.8, { fiberRestricted: true })).not.toContain('fiberLow');
  });
  it('vegetable reminder only once the day is under way', () => {
    expect(vegetablesLow({ waterMl: 0, vegetablesG: 0, fiberG: 0 }, targets, 0.2)).toBe(false);
    expect(vegetablesLow({ waterMl: 0, vegetablesG: 0, fiberG: 0 }, targets, 0.5)).toBe(true);
    expect(vegetablesLow({ waterMl: 0, vegetablesG: 200, fiberG: 0 }, targets, 0.5)).toBe(false);
  });
});
