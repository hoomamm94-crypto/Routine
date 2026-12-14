import { useEffect, useState } from 'react';
import { toDateKey } from '../utils/date';

/**
 * Current local day key. Re-checks on a timer and whenever the app becomes
 * visible again, so midnight and time-zone changes switch to a new day
 * without losing earlier records.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey());
  useEffect(() => {
    const check = () => setToday((prev) => {
      const now = toDateKey();
      return now === prev ? prev : now;
    });
    const id = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return today;
}
