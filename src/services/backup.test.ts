import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BackupError, parseBackupText, validateBackup } from './backupValidation';
import * as repo from './repository';
import { resetDbConnection } from '../database/db';
import type { Profile } from '../types';

const profile: Profile = {
  age: 30, weightKg: 70, sex: 'male', activity: 'low', climate: 'warm', wakeTime: '07:00', sleepTime: '23:00',
  fluidLimitMl: null, fiberRestricted: false, customTargets: {}, createdAt: 1.7e12, updatedAt: 1.7e12,
};
const targets = { waterMl: 2000, vegetablesG: 300, fiberG: 30 };

beforeEach(async () => {
  resetDbConnection();
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase('routine-db');
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
});

describe('repository + backup round trip', () => {
  it('persists entries per day and keeps history after the date changes', async () => {
    await repo.saveProfile(profile);
    await repo.addWater(250, targets, new Date(2026, 11, 13, 9));
    await repo.addWater(500, targets, new Date(2026, 11, 14, 9));
    await repo.addFood({ foodId: 'broccoli', name: 'Broccoli', grams: 80, fiberG: 2.6, isVegetable: true }, targets, new Date(2026, 11, 13, 13));
    const d13 = await repo.loadDay('2026-12-13');
    const d14 = await repo.loadDay('2026-12-14');
    expect(d13.water.map((w) => w.ml)).toEqual([250]);
    expect(d13.food).toHaveLength(1);
    expect(d14.water.map((w) => w.ml)).toEqual([500]);
    const hist = await repo.loadHistory('2026-12-14');
    expect(hist).toHaveLength(1);
    expect(hist[0]).toMatchObject({ date: '2026-12-13', totals: { waterMl: 250, vegetablesG: 80, fiberG: 2.6 }, targets });
  });

  it('exports, validates and restores all data atomically', async () => {
    await repo.saveProfile(profile);
    await repo.saveSettings({ ...repo.defaultSettings(), language: 'ar' });
    await repo.addWater(300, targets, new Date(2026, 11, 10, 9));
    await repo.addFood({ foodId: 'oats', name: 'Oats', grams: 40, fiberG: 4, isVegetable: false }, targets, new Date(2026, 11, 10, 8));
    const backup = validateBackup(JSON.parse(JSON.stringify(await repo.exportAll())));
    expect(backup.water).toHaveLength(1);

    // Change data, then restore the backup.
    await repo.addWater(999, targets, new Date(2026, 11, 11, 9));
    await repo.importAll(backup);
    expect((await repo.loadDay('2026-12-11')).water).toHaveLength(0);
    expect((await repo.loadDay('2026-12-10')).water[0].ml).toBe(300);
    expect((await repo.loadSettings()).language).toBe('ar');
    expect((await repo.loadProfile())?.climate).toBe('warm');
  });

  it('rejects malformed backups without touching the database', async () => {
    await repo.addWater(300, targets, new Date(2026, 11, 10, 9));
    const bad = [
      'not json',
      '{"app":"other"}',
      JSON.stringify({ app: 'routine', schemaVersion: 1, exportedAt: 'x', profile: null, settings: null, water: [{ id: 'a', date: '2026-13-01', ml: 1, at: 1.7e12 }], food: [], days: [] }),
      JSON.stringify({ app: 'routine', schemaVersion: 1, exportedAt: 'x', profile: null, settings: null, water: [{ id: 'a', date: '2026-12-01', ml: -5, at: 1.7e12 }], food: [], days: [] }),
      JSON.stringify({ app: 'routine', schemaVersion: 1, exportedAt: 'x', profile: { age: 'x' }, settings: null, water: [], food: [], days: [] }),
      JSON.stringify({ app: 'routine', schemaVersion: 1, exportedAt: 'x', profile: null, settings: null, water: [{ id: 'a', date: '2026-12-01', ml: 5, at: 1.7e12 }, { id: 'a', date: '2026-12-01', ml: 5, at: 1.7e12 }], food: [], days: [] }),
      JSON.stringify({ app: 'routine', schemaVersion: 2, exportedAt: 'x', water: [], food: [], days: [] }),
    ];
    for (const text of bad) expect(() => parseBackupText(text), text).toThrow(BackupError);
    expect((await repo.loadDay('2026-12-10')).water).toHaveLength(1);
  });

  it('strips unknown fields', () => {
    const b = validateBackup({
      app: 'routine', schemaVersion: 1, exportedAt: 'x', profile: null, settings: null,
      water: [{ id: 'a', date: '2026-12-01', ml: 250, at: 1.7e12, evil: '<script>' }], food: [], days: [],
    });
    expect(b.water[0]).toEqual({ id: 'a', date: '2026-12-01', ml: 250, at: 1.7e12 });
  });
});
