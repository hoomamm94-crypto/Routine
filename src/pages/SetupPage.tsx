import { useState } from 'react';
import { ProfileForm, type ProfileDraft } from '../components/ProfileForm';
import { TargetsEditor } from '../components/TargetsEditor';
import { useAppData } from '../hooks/useAppData';
import { useI18n } from '../i18n/I18nContext';
import type { Profile, Targets } from '../types';

export function SetupPage() {
  const { t } = useI18n();
  const { saveProfile } = useAppData();
  const [draft, setDraft] = useState<ProfileDraft | null>(null);

  const finish = async (custom: Partial<Targets>) => {
    if (!draft) return;
    const now = Date.now();
    const profile: Profile = { ...draft, customTargets: custom, createdAt: now, updatedAt: now };
    // Ask the browser to protect our storage from automatic eviction.
    await navigator.storage?.persist?.().catch(() => false);
    await saveProfile(profile);
  };

  return (
    <main className="page">
      {!draft ? (
        <>
          <section className="intro">
            <img src="./icons/icon-192.png" alt="" width={72} height={72} />
            <h2>{t('welcomeTitle')}</h2>
            <p>{t('welcomeText')}</p>
            <p className="muted">{t('setupHint')}</p>
          </section>
          <section className="card card--plain">
            <ProfileForm submitLabel={t('startButton')} onSubmit={setDraft} />
          </section>
        </>
      ) : (
        <section className="card card--plain">
          <h2 className="card__title">{t('yourTargets')}</h2>
          <TargetsEditor profile={draft} custom={{}} submitLabel={t('continue')} onSave={finish} />
          <button type="button" className="btn btn--ghost btn--block" onClick={() => setDraft(null)}>{t('back')}</button>
        </section>
      )}
    </main>
  );
}
