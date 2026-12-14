interface Props {
  fraction: number;
  tone: 'water' | 'veg' | 'fiber';
  label: string;
}

/** Simple accessible progress bar. Fills from the start edge (right in Arabic). */
export function ProgressBar({ fraction, tone, label }: Props) {
  const pct = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  return (
    <div className={`progress progress--${tone}`} role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <div className="progress__fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
