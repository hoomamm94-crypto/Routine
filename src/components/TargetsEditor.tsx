import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { LIMITS, calculateTargets, type ProfileInputs } from '../services/targets';
import type { Targets } from '../types';
import { NumberField, inRange, parseNum } from './NumberField';

interface Props {
  profile: ProfileInputs;
  custom: Partial<Targets>;
  submitLabel: string;
  onSave: (custom: Partial<Targets>) => void | Promise<void>;
}

const FIELDS: { key: keyof Targets; label: 'targetWater' | 'targetVeg' | 'targetFiber'; limits: readonly [number, number] }[] = [
  { key: 'waterMl', label: 'targetWater', limits: LIMITS.waterMl },
  { key: 'vegetablesG', label: 'targetVeg', limits: LIMITS.vegetablesG },
  { key: 'fiberG', label: 'targetFiber', limits: LIMITS.fiberG },
];

/** Shows calculated targets and lets the user override any of them. */
export function TargetsEditor({ profile, custom, submitLabel, onSave }: Props) {
  const { t, n } = useI18n();
  const calc = calculateTargets(profile);
  const [values, setValues] = useState<Record<keyof Targets, string>>({
    waterMl: String(custom.waterMl ?? calc.waterMl),
    vegetablesG: String(custom.vegetablesG ?? calc.vegetablesG),
    fiberG: String(custom.fiberG ?? calc.fiberG),
  });
  const [tried, setTried] = useState(false);

  const errors = Object.fromEntries(
    FIELDS.map(({ key, limits }) => [key, inRange(parseNum(values[key]), limits[0], limits[1]) ? null : t('invalidNumber', { min: limits[0], max: limits[1] })]),
  ) as Record<keyof Targets, string | null>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const out: Partial<Targets> = {};
    for (const { key } of FIELDS) {
      const v = Math.round(parseNum(values[key])!);
      if (v !== calc[key]) out[key] = v; // only store values that differ from the estimate
    }
    await onSave(out);
  };

  const reset = () => setValues({ waterMl: String(calc.waterMl), vegetablesG: String(calc.vegetablesG), fiberG: String(calc.fiberG) });

  return (
    <form className="form" onSubmit={submit} noValidate data-testid="targets-form">
      <div className="grid-3">
        {FIELDS.map(({ key, label, limits }) => (
          <NumberField key={key} name={key} label={t(label)} value={values[key]}
            onChange={(v) => setValues((s) => ({ ...s, [key]: v }))} min={limits[0]} max={limits[1]}
            hint={t('calculated', { n: n(calc[key]) })} error={tried ? errors[key] : null} />
        ))}
      </div>
      {profile.fluidLimitMl ? <p className="hint">{t('fluidLimitHint')}</p> : null}
      <p className="note">{t('targetsEstimateNote')}</p>
      <p className="note">{t('targetsMedicalNote')}</p>
      <div className="row">
        <button type="button" className="btn btn--ghost" onClick={reset}>{t('resetToCalculated')}</button>
        <button type="submit" className="btn btn--primary grow" data-testid="targets-save">{submitLabel}</button>
      </div>
    </form>
  );
}
