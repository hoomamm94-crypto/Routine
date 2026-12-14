import { useId } from 'react';

interface Props {
  label: string;
  value: string;
  onChange: (v: string) => void;
  min?: number;
  max?: number;
  step?: number | 'any';
  error?: string | null;
  hint?: string;
  placeholder?: string;
  decimal?: boolean;
  name?: string;
}

export function NumberField({ label, value, onChange, min, max, step, error, hint, placeholder, decimal, name }: Props) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type="number"
        inputMode={decimal ? 'decimal' : 'numeric'}
        dir="ltr"
        value={value}
        min={min}
        max={max}
        step={step ?? 'any'}
        placeholder={placeholder}
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && !error && <small className="field__hint">{hint}</small>}
      {error && <small className="field__error" role="alert">{error}</small>}
    </div>
  );
}

/** Parse a user-typed number (accepts Arabic-Indic digits and comma decimals). */
export function parseNum(s: string): number | null {
  const normalized = s
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٫,]/g, '.');
  if (normalized === '') return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export function inRange(n: number | null, min: number, max: number): n is number {
  return n !== null && n >= min && n <= max;
}
