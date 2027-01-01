import { CATEGORY_META, COPY } from '../content/categories';
import type { ClassScore } from '../engine/types';

interface ProbabilityBarsProps {
  /** 5 ClassScore; tampil urut dari skor terbesar (share menurun). */
  scores: readonly ClassScore[];
}

/** Bar "Kemiripan dengan tiap kategori" — FR-21/FR-22. */
export function ProbabilityBars({ scores }: ProbabilityBarsProps) {
  return (
    <div className="bars">
      <h4 className="section-subtitle">{COPY.resultBars}</h4>
      <ul className="bars-list">
        {scores.map((s) => {
          const meta = CATEGORY_META[s.category];
          const pct = Math.round(Math.max(0, Math.min(1, s.share)) * 100);
          return (
            <li key={s.category} className="bar-row">
              <span className="bar-label">
                <span aria-hidden="true">{meta.emoji}</span> {meta.label}
              </span>
              <span className="bar-track-cell">
                <span className="bar-track" aria-hidden="true">
                  <span
                    className="bar-fill"
                    style={{ width: `${pct}%`, backgroundColor: meta.color }}
                  />
                </span>
                <span className="bar-pct">{pct}%</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
