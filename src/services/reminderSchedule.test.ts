import { describe, expect, it } from 'vitest';
import { dailyReminderTimes, inReminderWindow, nextReminderAt, suggestedIntervalMin } from './reminderSchedule';
import type { ReminderSettings } from '../types';

const r = (p: Partial<ReminderSettings> = {}): ReminderSettings =>
  ({ enabled: true, intervalMode: 'auto', customIntervalMin: 60, snoozeUntil: null, lastReminderAt: null, ...p });
const at = (h: number, m = 0, day = 14) => new Date(2026, 11, day, h, m).getTime();
const input = (now: number, extra: object = {}) => ({
  now, wake: '07:00', sleep: '23:00', waterTodayMl: 0, targetMl: 2000, lastDrinkAt: null, reminders: r(), ...extra,
});

describe('reminder schedule', () => {
  it('spreads glasses across waking hours', () => {
    // 16 h awake, 8 glasses of 250 ml -> 120 min
    expect(suggestedIntervalMin('07:00', '23:00', 2000)).toBe(120);
    expect(suggestedIntervalMin('07:00', '23:00', 3000)).toBe(75);
    expect(suggestedIntervalMin('07:00', '23:00', 10000)).toBe(30); // clamped
  });
  it('first reminder 30 min after waking', () => {
    expect(nextReminderAt(input(at(7, 10)))).toBe(at(7, 30));
  });
  it('is due now when overdue', () => {
    const next = nextReminderAt(input(at(12), { lastDrinkAt: at(9) }))!;
    expect(next).toBe(at(11));
    expect(next <= at(12)).toBe(true);
  });
  it('counts from the last drink or last reminder', () => {
    expect(nextReminderAt(input(at(10), { lastDrinkAt: at(9, 45) }))).toBe(at(11, 45));
    expect(nextReminderAt(input(at(10), { reminders: r({ lastReminderAt: at(9, 50) }) }))).toBe(at(11, 50));
  });
  it('stops after reaching the target', () => {
    expect(nextReminderAt(input(at(12), { waterTodayMl: 2000 }))).toBeNull();
  });
  it('is off when disabled', () => {
    expect(nextReminderAt(input(at(12), { reminders: r({ enabled: false }) }))).toBeNull();
  });
  it('never schedules during sleep hours', () => {
    // last drink 22:00, +120 = 24:00 -> asleep -> next morning 07:30
    expect(nextReminderAt(input(at(22, 5), { lastDrinkAt: at(22) }))).toBe(at(7, 30, 15));
    expect(nextReminderAt(input(at(3)))).toBe(at(7, 30));
    expect(inReminderWindow(at(23, 30), '07:00', '23:00')).toBe(false);
    expect(inReminderWindow(at(22, 40), '07:00', '23:00')).toBe(false); // 30-min quiet margin
  });
  it('snooze fires exactly after the snooze time, even before the normal interval', () => {
    const rem = r({ lastReminderAt: at(10, 30), snoozeUntil: at(11) });
    expect(nextReminderAt(input(at(10, 31), { lastDrinkAt: at(9), reminders: rem }))).toBe(at(11));
    // A drink after snoozing returns to the normal interval from that drink.
    expect(nextReminderAt(input(at(10, 45), { lastDrinkAt: at(10, 40), reminders: rem }))).toBe(at(12, 40));
    // Snoozing into sleep hours moves to the next morning.
    expect(nextReminderAt(input(at(22, 30), { lastDrinkAt: at(20), reminders: r({ snoozeUntil: at(23, 30) }) }))).toBe(at(7, 30, 15));
  });
  it('respects snooze', () => {
    expect(nextReminderAt(input(at(12), { lastDrinkAt: at(9), reminders: r({ snoozeUntil: at(12, 30) }) }))).toBe(at(12, 30));
  });
  it('supports custom intervals', () => {
    expect(nextReminderAt(input(at(10), { lastDrinkAt: at(9, 45), reminders: r({ intervalMode: 'custom', customIntervalMin: 45 }) }))).toBe(at(10, 30));
  });
  it('handles a sleep time after midnight', () => {
    const i = { wake: '10:00', sleep: '01:30' };
    expect(nextReminderAt(input(at(0, 10), { ...i, lastDrinkAt: at(23, 0, 13) }))).toBe(at(1, 0));
    expect(nextReminderAt(input(at(1, 20), { ...i, lastDrinkAt: at(0, 0) }))).toBe(at(10, 30));
    expect(nextReminderAt(input(at(23), { ...i, lastDrinkAt: at(22, 30) }))).toBe(at(0, 30, 15));
  });
  it('builds daily reminder times for the calendar export', () => {
    expect(dailyReminderTimes('07:00', '23:00', 120)).toEqual(['07:30', '09:30', '11:30', '13:30', '15:30', '17:30', '19:30', '21:30']);
  });
});
