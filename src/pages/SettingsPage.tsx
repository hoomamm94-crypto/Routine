import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { NumberField, inRange, parseNum } from '../components/NumberField';
import { ProfileForm } from '../components/ProfileForm';
import { TargetsEditor } from '../components/TargetsEditor';
import { useAppData } from '../hooks/useAppData';
import { useReminders } from '../hooks/useReminders';
import { useToast } from '../hooks/useToast';
import { useI18n } from '../i18n/I18nContext';
import { downloadBackup, readBackupFile } from '../services/backup';
import { BackupError } from '../services/backupValidation';
import { buildReminderCalendar, downloadCalendar } from '../services/calendarExport';
import { permission, requestPermission, setPeriodicReminder, showWaterNotification } from '../services/notifications';
import { intervalFor, suggestedIntervalMin } from '../services/reminderSchedule';
import type { BackupFile, Lang } from '../types';
import { formatClock } from '../utils/date';

export function SettingsPage() {
  const { t } = useI18n();
  return (
    <main className="page settings">
      <LanguageSection />
      <section className="card card--plain">
        <h2 className="card__title">{t('targetsSection')}</h2>
        <TargetsSection />
      </section>
      <RemindersSection />
      <ProfileSection />
      <BackupSection />
      <AboutSection />
      <p className="muted small center">{t('version', { v: __APP_VERSION__ })}</p>
    </main>
  );
}

function LanguageSection() {
  const { t } = useI18n();
  const { settings, setLanguage } = useAppData();
  const opts: [Lang, string][] = [['ar', 'العربية'], ['en', 'English']];
  return (
    <section className="card card--plain">
      <h2 className="card__title">{t('languageSection')}</h2>
      <div className="choice__options">
        {opts.map(([l, label]) => (
          <button key={l} type="button" lang={l} className={`chip ${settings.language === l ? 'chip--on' : ''}`}
            aria-pressed={settings.language === l} onClick={() => setLanguage(l)}>{label}</button>
        ))}
      </div>
    </section>
  );
}

function TargetsSection() {
  const { t } = useI18n();
  const { profile, saveProfile } = useAppData();
  const { show } = useToast();
  if (!profile) return null;
  return (
    <TargetsEditor key={profile.updatedAt} profile={profile} custom={profile.customTargets} submitLabel={t('save')}
      onSave={async (customTargets) => {
        await saveProfile({ ...profile, customTargets, updatedAt: Date.now() });
        show({ text: t('saved') });
      }} />
  );
}

function ProfileSection() {
  const { t } = useI18n();
  const { profile, saveProfile } = useAppData();
  const { show } = useToast();
  if (!profile) return null;
  return (
    <section className="card card--plain">
      <h2 className="card__title">{t('profileSection')}</h2>
      <ProfileForm key={profile.updatedAt} initial={profile} submitLabel={t('save')}
        onSubmit={async (draft) => {
          await saveProfile({ ...profile, ...draft, updatedAt: Date.now() });
          show({ text: t('saved') });
        }} />
    </section>
  );
}

function RemindersSection() {
  const { t, n, lang } = useI18n();
  const { profile, settings, targets, updateReminders } = useAppData();
  const { nextAt } = useReminders();
  const { show } = useToast();
  const r = settings.reminders;
  const [perm, setPerm] = useState(permission());
  const [custom, setCustom] = useState(String(r.customIntervalMin));
  if (!profile || !targets) return null;
  const auto = suggestedIntervalMin(profile.wakeTime, profile.sleepTime, targets.waterMl);

  const toggle = async (enabled: boolean) => {
    if (enabled && perm === 'default') setPerm(await requestPermission());
    await updateReminders({ enabled, snoozeUntil: null });
    await setPeriodicReminder(enabled);
  };

  const saveCustom = (v: string) => {
    setCustom(v);
    const x = parseNum(v);
    if (inRange(x, 15, 240)) void updateReminders({ customIntervalMin: Math.round(x) });
  };

  const test = async () => {
    let p = perm;
    if (p === 'default') { p = await requestPermission(); setPerm(p); }
    const ok = await showWaterNotification(t('reminderTitle'), t('reminderBody', { left: n(targets.waterMl) }), t('snoozeAction'));
    show({ text: ok ? t('testSent') : t('testFailed') });
  };

  const calendar = () => {
    const ics = buildReminderCalendar(profile.wakeTime, profile.sleepTime,
      intervalFor(r, profile.wakeTime, profile.sleepTime, targets.waterMl), t('reminderTitle'), t('appName'));
    downloadCalendar(ics);
  };

  const customErr = inRange(parseNum(custom), 15, 240) ? null : t('invalidNumber', { min: 15, max: 240 });

  return (
    <section className="card card--plain" data-testid="reminders">
      <h2 className="card__title">{t('remindersTitle')}</h2>
      <label className="check switch">
        <input type="checkbox" checked={r.enabled} onChange={(e) => toggle(e.target.checked)} data-testid="reminders-toggle" />
        {t('remindersEnable')}
      </label>
      {perm === 'denied' && <p className="hint hint--warn">{t('notifPermissionDenied')}</p>}
      {perm === 'unsupported' && <p className="hint hint--warn">{t('notifUnsupported')}</p>}
      {r.enabled && (
        <>
          <fieldset className="field choice">
            <legend>{t('remindersInterval')}</legend>
            <div className="choice__options">
              <label className={`chip ${r.intervalMode === 'auto' ? 'chip--on' : ''}`}>
                <input type="radio" name="interval" checked={r.intervalMode === 'auto'} onChange={() => updateReminders({ intervalMode: 'auto' })} />
                {t('intervalAuto', { n: auto })}
              </label>
              <label className={`chip ${r.intervalMode === 'custom' ? 'chip--on' : ''}`}>
                <input type="radio" name="interval" checked={r.intervalMode === 'custom'} onChange={() => updateReminders({ intervalMode: 'custom' })} />
                {t('intervalCustom')}
              </label>
            </div>
          </fieldset>
          {r.intervalMode === 'custom' && (
            <NumberField name="interval" label={t('intervalMinutes')} value={custom} onChange={saveCustom} min={15} max={240} step={15} error={customErr} />
          )}
          <p className="muted" data-testid="next-reminder">
            {nextAt ? t('nextReminder', { time: formatClock(nextAt, lang) }) : t('noNextReminder')}
          </p>
          {r.snoozeUntil && r.snoozeUntil > Date.now() && (
            <p className="row">
              <span>{t('snoozedUntil', { time: formatClock(r.snoozeUntil, lang) })}</span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => updateReminders({ snoozeUntil: null })}>{t('cancelSnooze')}</button>
            </p>
          )}
          {perm !== 'unsupported' && (
            <button type="button" className="btn btn--ghost btn--block" onClick={test}>{t('testNotification')}</button>
          )}
        </>
      )}
      <details className="note-box">
        <summary>{t('notifLimitTitle')}</summary>
        <p>{t('notifLimitText')}</p>
      </details>
      <details className="note-box">
        <summary>{t('calendarTitle')}</summary>
        <p>{t('calendarText')}</p>
        <button type="button" className="btn btn--ghost btn--block" onClick={calendar}>{t('calendarButton')}</button>
      </details>
    </section>
  );
}

function BackupSection() {
  const { t } = useI18n();
  const { restore } = useAppData();
  const { show } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const exportNow = async () => {
    const file = await downloadBackup();
    show({ text: t('exported', { file }) });
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    setError(null);
    if (!f) return;
    try {
      setPending(await readBackupFile(f));
    } catch (err) {
      const reason = err instanceof BackupError || err instanceof Error ? err.message : String(err);
      setError(t('restoreInvalid', { reason }));
    }
  };

  const confirm = async () => {
    if (!pending) return;
    const b = pending;
    setPending(null);
    try {
      await restore(b);
      show({ text: t('restored') });
    } catch (err) {
      setError(t('restoreInvalid', { reason: err instanceof Error ? err.message : String(err) }));
    }
  };

  const days = pending ? new Set([...pending.water.map((w) => w.date), ...pending.food.map((f) => f.date)]).size : 0;

  return (
    <section className="card card--plain">
      <h2 className="card__title">{t('backupSection')}</h2>
      <p className="muted">{t('backupText')}</p>
      <div className="stack">
        <button type="button" className="btn btn--primary btn--block" onClick={exportNow} data-testid="export">{t('exportButton')}</button>
        <button type="button" className="btn btn--ghost btn--block" onClick={() => fileRef.current?.click()}>{t('importButton')}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} data-testid="import-file" />
      </div>
      {error && <p className="field__error" role="alert" data-testid="restore-error">{error}</p>}
      <ConfirmDialog open={!!pending} title={t('restoreConfirmTitle')} confirmLabel={t('restoreConfirm')} cancelLabel={t('cancel')} danger
        onConfirm={confirm} onCancel={() => setPending(null)}
        extra={<button type="button" className="btn btn--ghost btn--block" onClick={exportNow}>{t('restoreSaveFirst')}</button>}>
        {pending && (
          <p>{t('restoreConfirmText', {
            date: new Date(pending.exportedAt).toLocaleString(),
            water: pending.water.length, food: pending.food.length, days,
          })}</p>
        )}
      </ConfirmDialog>
    </section>
  );
}

function AboutSection() {
  const { t } = useI18n();
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);
  return (
    <section className="card card--plain">
      <h2 className="card__title">{t('aboutSection')}</h2>
      <p>{t('aboutText')}</p>
      {persisted !== null && <p className="muted small">{persisted ? t('storagePersisted') : t('storageNotPersisted')}</p>}
      <p className="note">{t('disclaimer')}</p>
    </section>
  );
}
