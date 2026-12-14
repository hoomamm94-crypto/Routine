import { useEffect, useState } from 'react';
import { ProgressBar } from '../components/ProgressBar';
import { useAppData } from '../hooks/useAppData';
import { useI18n } from '../i18n/I18nContext';
import { loadHistory, type HistoryDay } from '../services/repository';
import { progress } from '../services/nutrition';
import { formatDay } from '../utils/date';

export function HistoryPage() {
  const { today, targets } = useAppData();
  const { t, n, lang } = useI18n();
  const [days, setDays] = useState<HistoryDay[] | null>(null);

  useEffect(() => {
    loadHistory(today, 90).then(setDays).catch(() => setDays([]));
  }, [today]);

  if (!days || !targets) return <main className="page" />;
  return (
    <main className="page">
      <h2 className="section-title">{t('historyTitle')}</h2>
      {days.length === 0 && <p className="muted card card--plain">{t('noHistory')}</p>}
      <ul className="history" data-testid="history-list">
        {days.map((d) => {
          const g = d.targets ?? targets;
          const rows = [
            { tone: 'water' as const, label: t('water'), p: progress(d.totals.waterMl, g.waterMl), unit: t('ml'), dec: 0 },
            { tone: 'veg' as const, label: t('vegetables'), p: progress(d.totals.vegetablesG, g.vegetablesG), unit: t('g'), dec: 0 },
            { tone: 'fiber' as const, label: t('fiber'), p: progress(d.totals.fiberG, g.fiberG), unit: t('g'), dec: 1 },
          ];
          return (
            <li key={d.date} className="card card--plain history__day" data-date={d.date}>
              <h3>{formatDay(d.date, lang)}</h3>
              {rows.map((r) => (
                <div key={r.tone} className="history__row">
                  <span className="history__label">{r.label}{r.p.reached ? ' ✓' : ''}</span>
                  <ProgressBar fraction={r.p.fraction} tone={r.tone} label={r.label} />
                  <span className="history__val">{n(r.p.value, r.dec)}/{n(r.p.target)} {r.unit}</span>
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
