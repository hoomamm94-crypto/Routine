import { describe, expect, it } from 'vitest';
import { addDays, awakeMinutes, dayProgressFraction, isAwakeAt, isDateKey, toDateKey } from './date';

describe('dates', () => {
  it('uses the local calendar day', () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toDateKey(new Date(2026, 0, 6, 0, 0))).toBe('2026-01-06');
  });
  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('validates date keys', () => {
    expect(isDateKey('2026-02-29')).toBe(false);
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(isDateKey('2026-1-1')).toBe(false);
  });
  it('computes waking windows, including after midnight', () => {
    expect(awakeMinutes('07:00', '23:00')).toBe(960);
    expect(awakeMinutes('10:00', '01:30')).toBe(930);
    expect(isAwakeAt(new Date(2026, 0, 1, 0, 45), '10:00', '01:30')).toBe(true);
    expect(isAwakeAt(new Date(2026, 0, 1, 5, 0), '10:00', '01:30')).toBe(false);
  });
  it('computes day progress', () => {
    expect(dayProgressFraction(new Date(2026, 0, 1, 15, 0), '07:00', '23:00')).toBe(0.5);
    expect(dayProgressFraction(new Date(2026, 0, 1, 5, 0), '07:00', '23:00')).toBe(0);
    expect(dayProgressFraction(new Date(2026, 0, 1, 23, 30), '07:00', '23:00')).toBe(1);
    expect(dayProgressFraction(new Date(2026, 0, 1, 0, 30), '10:00', '01:30')).toBe(0);
  });
});
