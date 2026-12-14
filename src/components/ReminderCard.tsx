import { useAppData } from '../hooks/useAppData';
import { useReminders } from '../hooks/useReminders';
import { useI18n } from '../i18n/I18nContext';
import { BellIcon, CloseIcon } from './Icons';

/** In-app water reminder with drink and snooze options. */
export function ReminderCard() {
  const { active, snooze, dismiss } = useReminders();
  const { targets, totals, addWater } = useAppData();
  const { t, n } = useI18n();
  if (!active || !targets) return null;
  const left = Math.max(0, targets.waterMl - totals.waterMl);
  return (
    <section className="reminder" role="alert" data-testid="reminder">
      <header>
        <BellIcon />
        <strong>{t('reminderTitle')}</strong>
        <button type="button" className="icon-btn" aria-label={t('close')} onClick={dismiss}><CloseIcon width={18} height={18} /></button>
      </header>
      <p>{t('reminderBody', { left: n(left) })}</p>
      <div className="reminder__actions">
        <button type="button" className="btn btn--water" onClick={() => addWater(250)}>{t('reminderDrink')}</button>
        <span className="muted small">{t('snooze')}:</span>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => snooze(15)}>{t('snooze15')}</button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => snooze(30)}>{t('snooze30')}</button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => snooze(60)}>{t('snooze60')}</button>
      </div>
    </section>
  );
}
