import { useAppData } from '../hooks/useAppData';
import { useI18n } from '../i18n/I18nContext';
import { progress } from '../services/nutrition';
import { vegetablesLow } from '../services/feedback';
import { ProgressBar } from './ProgressBar';
import { GrainIcon, LeafIcon, PlusIcon } from './Icons';

export function VegetableCard({ onAdd, dayFraction }: { onAdd: () => void; dayFraction: number }) {
  const { totals, targets } = useAppData();
  const { t, n } = useI18n();
  if (!targets) return null;
  const p = progress(totals.vegetablesG, targets.vegetablesG);
  const low = vegetablesLow(totals, targets, dayFraction);
  return (
    <section className="card card--veg" aria-labelledby="veg-title">
      <header className="card__head">
        <span className="card__icon"><LeafIcon /></span>
        <h2 id="veg-title">{t('vegetables')}</h2>
        <span className="card__status" data-testid="veg-remaining">
          {p.reached ? t('goalReached') : t('remaining', { n: `${n(p.remaining)} ${t('g')}` })}
        </span>
      </header>
      <p className="card__amount" data-testid="veg-total">
        <strong>{n(p.value)}</strong> / {n(p.target)} {t('g')}
        <small className="muted"> · {t('servings', { n: n(p.value / 80, 1) })}</small>
      </p>
      <ProgressBar fraction={p.fraction} tone="veg" label={t('vegetables')} />
      {low && <p className="hint hint--veg" role="note" data-testid="veg-reminder">{t('vegReminder')}</p>}
      <button type="button" className="btn btn--veg btn--block" onClick={onAdd} data-testid="add-veg">
        <PlusIcon width={18} height={18} /> {t('addVegetables')}
      </button>
    </section>
  );
}

export function FiberCard({ onAdd }: { onAdd: () => void }) {
  const { totals, targets } = useAppData();
  const { t, n } = useI18n();
  if (!targets) return null;
  const p = progress(totals.fiberG, targets.fiberG);
  return (
    <section className="card card--fiber" aria-labelledby="fiber-title">
      <header className="card__head">
        <span className="card__icon"><GrainIcon /></span>
        <h2 id="fiber-title">{t('fiber')}</h2>
        <span className="card__status" data-testid="fiber-remaining">
          {p.reached ? t('goalReached') : t('remaining', { n: `${n(p.remaining, 1)} ${t('g')}` })}
        </span>
      </header>
      <p className="card__amount" data-testid="fiber-total">
        <strong>{n(p.value, 1)}</strong> / {n(p.target)} {t('g')}
      </p>
      <ProgressBar fraction={p.fraction} tone="fiber" label={t('fiber')} />
      <p className="muted small">{t('fiberFromVeg')}</p>
      <button type="button" className="btn btn--fiber btn--block" onClick={onAdd} data-testid="add-fiber">
        <PlusIcon width={18} height={18} /> {t('addFiberFood')}
      </button>
    </section>
  );
}
