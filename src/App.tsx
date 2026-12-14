import { Header } from './components/Header';
import { StatusBanners } from './components/StatusBanners';
import { ToastView } from './components/Toast';
import { AppDataProvider, useAppData } from './hooks/useAppData';
import { useHashRoute } from './hooks/useHashRoute';
import { ReminderProvider } from './hooks/useReminders';
import { ToastProvider } from './hooks/useToast';
import { I18nProvider } from './i18n/I18nContext';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { SetupPage } from './pages/SetupPage';

function Shell() {
  const { ready, profile } = useAppData();
  const [route, go] = useHashRoute();
  if (!ready) return <div className="splash" aria-busy="true" />;
  const setup = !profile;
  return (
    <div className="app">
      <Header route={setup ? 'home' : route} go={go} showNav={!setup} />
      <StatusBanners />
      {setup ? <SetupPage /> : route === 'settings' ? <SettingsPage /> : route === 'history' ? <HistoryPage /> : <DashboardPage />}
      <ToastView />
    </div>
  );
}

function WithLanguage() {
  const { settings } = useAppData();
  return (
    <I18nProvider lang={settings.language}>
      <ToastProvider>
        <ReminderProvider>
          <Shell />
        </ReminderProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

export default function App() {
  return (
    <AppDataProvider>
      <WithLanguage />
    </AppDataProvider>
  );
}
