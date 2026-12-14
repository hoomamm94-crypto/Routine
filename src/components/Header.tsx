import { useAppData } from '../hooks/useAppData';
import { useI18n } from '../i18n/I18nContext';
import type { Route } from '../hooks/useHashRoute';
import { BackIcon, CalendarIcon, GearIcon } from './Icons';
import { formatDay } from '../utils/date';

interface Props {
  route: Route;
  go: (r: Route) => void;
  showNav: boolean;
}

export function Header({ route, go, showNav }: Props) {
  const { t, lang } = useI18n();
  const { settings, setLanguage, today } = useAppData();
  const title = route === 'settings' ? t('settings') : route === 'history' ? t('history') : null;
  return (
    <header className="topbar">
      {route !== 'home' ? (
        <button type="button" className="icon-btn" aria-label={t('back')} onClick={() => go('home')}><BackIcon /></button>
      ) : (
        <img src="./icons/icon-192.png" alt="" className="topbar__logo" width={32} height={32} />
      )}
      <div className="topbar__title">
        {title ? <h1>{title}</h1> : (
          <>
            <h1>{t('appName')} <span className="topbar__alt">| {t('appNameAlt')}</span></h1>
            <span className="topbar__date">{formatDay(today, lang)}</span>
          </>
        )}
      </div>
      <button type="button" className="lang-btn" aria-label={t('langSwitchLabel')} data-testid="lang-toggle"
        onClick={() => setLanguage(settings.language === 'ar' ? 'en' : 'ar')}>
        {t('langSwitch')}
      </button>
      {showNav && route === 'home' && (
        <>
          <button type="button" className="icon-btn" aria-label={t('history')} onClick={() => go('history')} data-testid="nav-history"><CalendarIcon /></button>
          <button type="button" className="icon-btn" aria-label={t('settings')} onClick={() => go('settings')} data-testid="nav-settings"><GearIcon /></button>
        </>
      )}
    </header>
  );
}
