import { useI18n } from '../i18n/I18nContext';
import { useOnline, useServiceWorker } from '../hooks/useServiceWorker';

export function StatusBanners() {
  const { t } = useI18n();
  const online = useOnline();
  const { updateAvailable, applyUpdate } = useServiceWorker();
  return (
    <>
      {!online && <div className="banner banner--offline" role="status">{t('offlineNow')}</div>}
      {updateAvailable && (
        <div className="banner banner--update" role="status">
          <span>{t('updateAvailable')}</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={applyUpdate}>{t('updateNow')}</button>
        </div>
      )}
    </>
  );
}
