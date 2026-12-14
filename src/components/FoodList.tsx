import { useAppData } from '../hooks/useAppData';
import { useI18n } from '../i18n/I18nContext';
import { findFood } from '../data/foods';
import type { FoodEntry, Lang } from '../types';
import { formatClock } from '../utils/date';
import { LeafIcon, TrashIcon } from './Icons';

export function foodLabel(e: FoodEntry, lang: Lang): string {
  const f = findFood(e.foodId);
  return f ? f[lang] : e.name;
}

/** Today's food entries — each listed (and counted) exactly once. */
export function FoodList() {
  const { food, removeFood } = useAppData();
  const { t, n, lang } = useI18n();
  return (
    <section className="card card--plain" aria-labelledby="food-title">
      <h2 id="food-title" className="card__title">{t('todaysFood')}</h2>
      {food.length === 0 ? (
        <p className="muted">{t('noFoodYet')}</p>
      ) : (
        <ul className="food-list" data-testid="food-list">
          {[...food].reverse().map((e) => (
            <li key={e.id}>
              <div className="food-list__main">
                <span className="food-list__name">
                  {e.isVegetable && <LeafIcon width={14} height={14} className="veg-dot" />}
                  {foodLabel(e, lang)}
                </span>
                <span className="muted small">
                  <span dir="ltr">{formatClock(e.at, lang)}</span> · {n(e.grams)} {t('g')} · {t('fiber')} {n(e.fiberG, 1)} {t('g')}
                </span>
              </div>
              <button type="button" className="icon-btn" aria-label={`${t('delete')} ${foodLabel(e, lang)}`}
                onClick={() => removeFood(e.id)}>
                <TrashIcon width={18} height={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
