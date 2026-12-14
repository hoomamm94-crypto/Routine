import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { Activity, Climate, Profile, Sex } from '../types';
import { LIMITS } from '../services/targets';
import { NumberField, inRange, parseNum } from './NumberField';

export type ProfileDraft = Omit<Profile, 'customTargets' | 'createdAt' | 'updatedAt'>;

interface Props {
  initial?: Partial<ProfileDraft>;
  submitLabel: string;
  onSubmit: (p: ProfileDraft) => void;
}

function Choice<T extends string>({ label, name, value, options, onChange }: {
  label: string; name: string; value: T; options: [T, string][]; onChange: (v: T) => void;
}) {
  return (
    <fieldset className="field choice">
      <legend>{label}</legend>
      <div className="choice__options">
        {options.map(([v, text]) => (
          <label key={v} className={`chip ${value === v ? 'chip--on' : ''}`}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ProfileForm({ initial, submitLabel, onSubmit }: Props) {
  const { t } = useI18n();
  const [age, setAge] = useState(initial?.age?.toString() ?? '');
  const [weight, setWeight] = useState(initial?.weightKg?.toString() ?? '');
  const [sex, setSex] = useState<Sex>(initial?.sex ?? 'unspecified');
  const [activity, setActivity] = useState<Activity>(initial?.activity ?? 'low');
  const [climate, setClimate] = useState<Climate>(initial?.climate ?? 'temperate');
  const [wake, setWake] = useState(initial?.wakeTime ?? '07:00');
  const [sleep, setSleep] = useState(initial?.sleepTime ?? '23:00');
  const [fluid, setFluid] = useState(initial?.fluidLimitMl ? String(initial.fluidLimitMl) : '');
  const [fiberRestricted, setFiberRestricted] = useState(initial?.fiberRestricted ?? false);
  const [tried, setTried] = useState(false);

  const ageN = parseNum(age);
  const weightN = parseNum(weight);
  const fluidN = parseNum(fluid);
  const err = (n: number | null, [min, max]: readonly [number, number], optional = false) =>
    optional && n === null ? null : inRange(n, min, max) ? null : t('invalidNumber', { min, max });
  const errors = {
    age: err(ageN, LIMITS.age),
    weight: err(weightN, LIMITS.weightKg),
    fluid: err(fluidN, LIMITS.fluidLimitMl, true),
    times: wake && sleep && wake !== sleep ? null : '—',
  };
  const valid = !errors.age && !errors.weight && !errors.fluid && !errors.times;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!valid) return;
    onSubmit({
      age: Math.round(ageN!),
      weightKg: Math.round(weightN! * 10) / 10,
      sex, activity, climate,
      wakeTime: wake,
      sleepTime: sleep,
      fluidLimitMl: fluidN ? Math.round(fluidN) : null,
      fiberRestricted,
    });
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="grid-2">
        <NumberField name="age" label={t('age')} value={age} onChange={setAge} min={LIMITS.age[0]} max={LIMITS.age[1]} step={1} error={tried ? errors.age : null} />
        <NumberField name="weight" label={t('weight')} value={weight} onChange={setWeight} min={LIMITS.weightKg[0]} max={LIMITS.weightKg[1]} decimal error={tried ? errors.weight : null} />
      </div>
      <Choice label={t('sex')} name="sex" value={sex} onChange={setSex}
        options={[['female', t('female')], ['male', t('male')], ['unspecified', t('unspecified')]]} />
      <Choice label={t('activity')} name="activity" value={activity} onChange={setActivity}
        options={[['low', t('activityLow')], ['moderate', t('activityModerate')], ['high', t('activityHigh')]]} />
      <Choice label={t('climate')} name="climate" value={climate} onChange={setClimate}
        options={[['temperate', t('climateTemperate')], ['warm', t('climateWarm')], ['hot', t('climateHot')]]} />
      <div className="grid-2">
        <div className="field">
          <label htmlFor="wake">{t('wakeTime')}</label>
          <input id="wake" name="wake" type="time" dir="ltr" value={wake} onChange={(e) => setWake(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="sleep">{t('sleepTime')}</label>
          <input id="sleep" name="sleep" type="time" dir="ltr" value={sleep} onChange={(e) => setSleep(e.target.value)} required />
        </div>
      </div>
      <details className="medical" open={!!(initial?.fluidLimitMl || initial?.fiberRestricted)}>
        <summary>{t('medicalTitle')}</summary>
        <NumberField name="fluidLimit" label={t('fluidLimit')} value={fluid} onChange={setFluid}
          min={LIMITS.fluidLimitMl[0]} max={LIMITS.fluidLimitMl[1]} hint={t('fluidLimitHint')} error={tried ? errors.fluid : null} />
        <label className="check">
          <input type="checkbox" checked={fiberRestricted} onChange={(e) => setFiberRestricted(e.target.checked)} />
          {t('fiberRestricted')}
        </label>
      </details>
      <button type="submit" className="btn btn--primary btn--block">{submitLabel}</button>
    </form>
  );
}
