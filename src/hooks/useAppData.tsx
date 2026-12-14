import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { FoodEntry, Profile, ReminderSettings, Settings, Targets, WaterEntry } from '../types';
import * as repo from '../services/repository';
import { effectiveTargets } from '../services/targets';
import { computeTotals, type DayTotals } from '../services/nutrition';
import { useToday } from './useToday';
import type { BackupFile, Lang } from '../types';
import { restoreBackup } from '../services/backup';
import { intervalFor } from '../services/reminderSchedule';
import { kvSet } from '../database/db';

interface AppData {
  ready: boolean;
  today: string;
  profile: Profile | null;
  settings: Settings;
  targets: Targets | null;
  water: WaterEntry[];
  food: FoodEntry[];
  totals: DayTotals;
  recentFiberAvg: number | null;
  saveProfile: (p: Profile) => Promise<void>;
  setLanguage: (l: Lang) => Promise<void>;
  updateReminders: (patch: Partial<ReminderSettings>) => Promise<void>;
  addWater: (ml: number) => Promise<WaterEntry | null>;
  removeWater: (id: string) => Promise<void>;
  addFood: (e: Omit<FoodEntry, 'id' | 'date' | 'at'>) => Promise<FoodEntry | null>;
  removeFood: (id: string) => Promise<void>;
  restore: (b: BackupFile) => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<AppData | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const today = useToday();
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<Settings>(repo.defaultSettings);
  const [water, setWater] = useState<WaterEntry[]>([]);
  const [food, setFood] = useState<FoodEntry[]>([]);
  const [recentFiberAvg, setRecentFiberAvg] = useState<number | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  // Guards against a double tap on "Add to today" writing the same food twice.
  const busy = useRef(false);

  const reload = useCallback(async () => {
    const [p, s, day, avg] = await Promise.all([
      repo.loadProfile(),
      repo.loadSettings(),
      repo.loadDay(today),
      repo.recentFiberAverage(today),
    ]);
    setProfile(p);
    setSettings(s);
    setWater(day.water);
    setFood(day.food);
    setRecentFiberAvg(avg);
    setReady(true);
  }, [today]);

  // Load on start and whenever the day changes.
  useEffect(() => {
    reload().catch((e) => {
      console.error('Failed to load data', e);
      setReady(true);
    });
  }, [reload]);

  // Data may change while hidden (e.g. snooze from a notification): refresh on return.
  useEffect(() => {
    const on = () => {
      if (document.visibilityState === 'visible') reload().catch(() => {});
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [reload]);

  const targets = useMemo(() => (profile ? effectiveTargets(profile) : null), [profile]);

  // The service worker's background reminder reads these (it has no React state).
  useEffect(() => {
    if (!profile || !targets) return;
    const intervalMin = intervalFor(settings.reminders, profile.wakeTime, profile.sleepTime, targets.waterMl);
    kvSet('derived', { targets, intervalMin }).catch(() => {});
  }, [profile, targets, settings.reminders]);
  const totals = useMemo(() => computeTotals(water, food), [water, food]);

  const saveProfile = useCallback(
    async (p: Profile) => {
      await repo.saveProfile(p);
      // Today's goal follows the new targets; past days keep theirs.
      await repo.setDayTargets(today, effectiveTargets(p));
      setProfile(p);
    },
    [today],
  );

  const saveSettings = useCallback(async (s: Settings) => {
    settingsRef.current = s;
    setSettings(s);
    await repo.saveSettings(s);
  }, []);

  const setLanguage = useCallback(
    (language: Lang) => saveSettings({ ...settingsRef.current, language }),
    [saveSettings],
  );

  const updateReminders = useCallback(
    (patch: Partial<ReminderSettings>) =>
      saveSettings({ ...settingsRef.current, reminders: { ...settingsRef.current.reminders, ...patch } }),
    [saveSettings],
  );

  const addWater = useCallback(
    async (ml: number) => {
      // Every tap is an intentional glass (mistakes can be undone), so no busy guard here.
      if (!targets) return null;
      const e = await repo.addWater(ml, targets);
      if (e.date === today) setWater((w) => [...w, e]);
      else await reload();
      return e;
    },
    [targets, today, reload],
  );

  const removeWater = useCallback(async (id: string) => {
    await repo.deleteWater(id);
    setWater((w) => w.filter((x) => x.id !== id));
  }, []);

  const addFood = useCallback(
    async (input: Omit<FoodEntry, 'id' | 'date' | 'at'>) => {
      if (!targets || busy.current) return null;
      busy.current = true;
      try {
        const e = await repo.addFood(input, targets);
        if (e.date === today) setFood((f) => [...f, e]);
        else await reload();
        return e;
      } finally {
        busy.current = false;
      }
    },
    [targets, today, reload],
  );

  const removeFood = useCallback(async (id: string) => {
    await repo.deleteFood(id);
    setFood((f) => f.filter((x) => x.id !== id));
  }, []);

  const restore = useCallback(
    async (b: BackupFile) => {
      await restoreBackup(b);
      await reload();
    },
    [reload],
  );

  const value: AppData = {
    ready, today, profile, settings, targets, water, food, totals, recentFiberAvg,
    saveProfile, setLanguage, updateReminders, addWater, removeWater, addFood, removeFood, restore, reload,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppData {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAppData outside provider');
  return c;
}
