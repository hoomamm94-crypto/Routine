import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import type { Lang } from '../types';
import { STRINGS, type StringKey } from './strings';

export type TFunc = (key: StringKey, vars?: Record<string, string | number>) => string;

interface I18n {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  t: TFunc;
  /** Format a number for display (Latin digits in both languages, for consistency with inputs). */
  n: (v: number, maxFraction?: number) => string;
}

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.title = lang === 'ar' ? 'روتيني | ROUTINE' : 'ROUTINE | روتيني';
  }, [lang, dir]);

  const t = useCallback<TFunc>(
    (key, vars) => {
      let s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
      return s;
    },
    [lang],
  );

  const n = useCallback(
    (v: number, maxFraction = 0) =>
      new Intl.NumberFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en-US', { maximumFractionDigits: maxFraction }).format(v),
    [lang],
  );

  const value = useMemo(() => ({ lang, dir, t, n }) as I18n, [lang, dir, t, n]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const c = useContext(Ctx);
  if (!c) throw new Error('useI18n outside provider');
  return c;
}
