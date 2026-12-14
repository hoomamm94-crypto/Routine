import { useAppData } from '../hooks/useAppData';
import { useI18n } from '../i18n/I18nContext';
import { buildFeedback } from '../services/feedback';

export function Feedback({ dayFraction }: { dayFraction: number }) {
  const { totals, targets, recentFiberAvg, profile } = useAppData();
  const { t } = useI18n();
  if (!targets || !profile) return null;
  const keys = buildFeedback({
    totals, targets, dayFraction, recentFiberAvg, fiberRestricted: profile.fiberRestricted,
  });
  return (
    <section className="feedback" aria-live="polite" data-testid="feedback">
      {keys.map((k) => (
        <p key={k} className={`feedback__item feedback__item--${k}`}>{t(`fb_${k}`)}</p>
      ))}
    </section>
  );
}
