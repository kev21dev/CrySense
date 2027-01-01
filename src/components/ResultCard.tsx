import { COPY, presentResult } from '../content/categories';
import type { ResultState } from '../types-ui';
import { Disclaimer } from './Disclaimer';
import { ProbabilityBars } from './ProbabilityBars';

interface ResultCardProps {
  resultState: ResultState;
  onAgain: () => void;
}

/** Kartu hasil analisis (FR-21..FR-24). */
export function ResultCard({ resultState, onAgain }: ResultCardProps) {
  const { result, audioUrl, truncated } = resultState;
  const view = presentResult(result);
  const isNonCry = view.fallbackReason === 'non_cry';

  return (
    <section className="card result-card" aria-labelledby="result-heading" aria-live="polite">
      <h2 id="result-heading" className="section-title">
        {COPY.resultHeading}
      </h2>

      <div className="result-head">
        <span className="result-emoji" aria-hidden="true">
          {view.emoji}
        </span>
        <div className="result-headtext">
          <p className="result-label">
            <span
              className="color-dot"
              style={{ backgroundColor: view.color }}
              aria-hidden="true"
            />
            {view.label}
          </p>
          {view.badge !== null && (
            <p className="match">
              <span className="match-label">Kecocokan pola:</span>{' '}
              <span className={`badge badge--${result.confidenceBand}`}>{view.badge}</span>
            </p>
          )}
        </div>
      </div>

      <p className="result-message">{view.message}</p>
      {isNonCry && <p className="retry-hint">{COPY.resultRetryHint}</p>}

      {audioUrl && (
        <div className="audio-block">
          <h3 className="section-subtitle">{COPY.resultAnalyzedAudio}</h3>
          <audio
            className="audio-player"
            controls
            src={audioUrl}
            preload="metadata"
            aria-label={COPY.resultAnalyzedAudio}
          >
            Browser ini tidak mendukung pemutar audio.
          </audio>
          {truncated && <p className="truncated-note">{COPY.resultTruncatedNote}</p>}
        </div>
      )}

      {view.factorsHeading !== null && view.factors.length > 0 && (
        <div className="factors">
          <h3 className="section-subtitle">{view.factorsHeading}</h3>
          <ul className="factor-list">
            {view.factors.map((factor) => (
              <li key={factor}>{factor}</li>
            ))}
          </ul>
        </div>
      )}

      {view.showBars && <ProbabilityBars scores={result.scores} />}

      <div className="result-actions">
        <button type="button" className="btn btn-secondary" onClick={onAgain}>
          {COPY.resultAgain}
        </button>
      </div>

      <Disclaimer />
    </section>
  );
}
