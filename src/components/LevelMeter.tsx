interface LevelMeterProps {
  /** Level 0..1. */
  level: number;
}

/** Level meter dekoratif (aria-hidden) — FR-06. */
export function LevelMeter({ level }: LevelMeterProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0));
  const pct = Math.round(clamped * 100);
  return (
    <div className="level-meter" aria-hidden="true">
      <div className="level-meter-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
