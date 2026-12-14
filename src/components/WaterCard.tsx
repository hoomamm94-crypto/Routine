import { useState, type FormEvent } from 'react';
import { useAppData } from '../hooks/useAppData';
import { useI18n } from '../i18n/I18nContext';
import { useToast } from '../hooks/useToast';
import { progress } from '../services/nutrition';
import { LIMITS } from '../services/targets';
import { formatClock } from '../utils/date';
import { ProgressBar } from './ProgressBar';
import { DropIcon, TrashIcon } from './Icons';
import { inRange, parseNum } from './NumberField';

export const QUICK_WATER = [150, 250, 450, 500];

export function WaterCard() {
  const { totals, targets, water, addWater, removeWater } = useAppData();
  const { t, n, lang } = useI18n();
  const { show } = useToast();
  const [custom, setCustom] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!targets) return null;
  const p = progress(totals.waterMl, targets.waterMl);

  const add = async (ml: number) => {
    const e = await addWater(ml);
    if (e) {
      show({
        text: t('waterAdded', { amount: `${n(ml)} ${t('ml')}` }),
        actionLabel: t('undo'),
        onAction: () => removeWater(e.id),
      });
    }
  };

  const submitCustom = (e: FormEvent) => {
    e.preventDefault();
    const v = parseNum(custom);
    const [min, max] = LIMITS.waterEntryMl;
    if (!inRange(v, min, max)) {
      setError(t('invalidNumber', { min, max }));
      return;
    }
    setError(null);
    setCustom('');
    void add(Math.round(v));
  };

  return (
    <section className="card card--water" aria-labelledby="water-title">
      <header className="card__head">
        <span className="card__icon"><DropIcon /></span>
        <h2 id="water-title">{t('water')}</h2>
        <span className="card__status" data-testid="water-remaining">
          {p.reached ? t('goalReached') : t('remaining', { n: `${n(p.remaining)} ${t('ml')}` })}
        </span>
      </header>
      <p className="card__amount" data-testid="water-total">
        <strong>{n(p.value)}</strong> / {n(p.target)} {t('ml')}
      </p>
      <ProgressBar fraction={p.fraction} tone="water" label={t('water')} />

      <div className="quick">
        {QUICK_WATER.map((ml) => (
          <button key={ml} type="button" className="btn btn--water" onClick={() => add(ml)}
            data-testid={`water-${ml}`}>
            +{n(ml)} <small>{t('ml')}</small>
          </button>
        ))}
      </div>
      <form className="inline-form" onSubmit={submitCustom} noValidate>
        <label className="sr-only" htmlFor="custom-water">{t('customAmount')}</label>
        <input id="custom-water" type="number" inputMode="numeric" dir="ltr" placeholder={t('customAmount')}
          value={custom} onChange={(e) => setCustom(e.target.value)} min={LIMITS.waterEntryMl[0]} max={LIMITS.waterEntryMl[1]}
          aria-invalid={!!error} />
        <button type="submit" className="btn btn--primary">{t('addCustom')}</button>
      </form>
      {error && <small className="field__error" role="alert">{error}</small>}

      {water.length > 0 && (
        <details className="entries">
          <summary>{t('waterEntries')} ({water.length})</summary>
          <ul>
            {[...water].reverse().map((w) => (
              <li key={w.id}>
                <span dir="ltr">{formatClock(w.at, lang)}</span>
                <span>{n(w.ml)} {t('ml')}</span>
                <button type="button" className="icon-btn" aria-label={`${t('delete')} ${n(w.ml)} ${t('ml')}`}
                  onClick={() => removeWater(w.id)}>
                  <TrashIcon width={18} height={18} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
