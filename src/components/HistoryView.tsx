import { useState } from 'react';
import { BAND_LABEL, COPY, presentResult } from '../content/categories';
import type { HistoryEntry } from '../engine/types';
import { ProbabilityBars } from './ProbabilityBars';

interface HistoryViewProps {
  entries: readonly HistoryEntry[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onStartAnalysis: () => void;
}

const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return dateFormatter.format(d);
  } catch {
    return iso;
  }
}

function formatDuration(sec: number): string {
  return `${sec.toFixed(1).replace('.', ',')} dtk`;
}

/** Tab Riwayat (FR-26..FR-30). Tidak ada pemutar audio di sini. */
export function HistoryView({ entries, onDelete, onClearAll, onStartAnalysis }: HistoryViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const toggle = (id: string) => setExpandedId((prev) => (prev === id ? null : id));

  if (entries.length === 0) {
    return (
      <section className="stack" aria-labelledby="history-empty-title">
        <h2 id="history-empty-title" className="view-title">
          {COPY.historyTitle}
        </h2>
        <div className="card empty-state">
          <p>{COPY.historyEmpty}</p>
          <button type="button" className="btn btn-primary" onClick={onStartAnalysis}>
            {COPY.historyStart}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="stack" aria-labelledby="history-title">
      <div className="view-header">
        <h2 id="history-title" className="view-title">
          {COPY.historyTitle}
        </h2>
        {!confirmOpen && (
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmOpen(true)}>
            {COPY.historyClearAll}
          </button>
        )}
      </div>

      {confirmOpen && (
        <div className="card confirm-box" role="alertdialog" aria-labelledby="history-confirm-text">
          <p id="history-confirm-text">{COPY.historyConfirm}</p>
          <div className="confirm-actions">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                onClearAll();
                setExpandedId(null);
                setConfirmOpen(false);
              }}
            >
              {COPY.historyConfirmYes}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmOpen(false)}>
              {COPY.historyConfirmNo}
            </button>
          </div>
        </div>
      )}

      <ul className="history-list">
        {entries.map((entry) => {
          const view = presentResult(entry.result);
          const expanded = expandedId === entry.id;
          const detailId = `history-detail-${entry.id}`;
          const sourceLabel =
            entry.source === 'upload' ? COPY.historySourceUpload : COPY.historySourceRecord;
          return (
            <li key={entry.id} className="card history-item">
              <div className="history-summary">
                <button
                  type="button"
                  className="history-toggle"
                  aria-expanded={expanded}
                  aria-controls={detailId}
                  onClick={() => toggle(entry.id)}
                >
                  <span className="history-emoji" aria-hidden="true">
                    {view.emoji}
                  </span>
                  <span className="history-main">
                    <span className="history-label">
                      <span
                        className="color-dot"
                        style={{ backgroundColor: view.color }}
                        aria-hidden="true"
                      />
                      {view.label}
                    </span>
                    <span className="history-date">{formatDate(entry.createdAt)}</span>
                    <span className="history-chips">
                      {view.badge !== null && (
                        <span className={`badge badge--${entry.result.confidenceBand}`}>
                          {`${BAND_LABEL[entry.result.confidenceBand]} (${Math.round(entry.result.confidence * 100)}%)`}
                        </span>
                      )}
                      <span className="chip">{sourceLabel}</span>
                      <span className="chip">{formatDuration(entry.durationSec)}</span>
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={COPY.historyDeleteEntry}
                  title={COPY.historyDeleteEntry}
                  onClick={() => onDelete(entry.id)}
                >
                  <span aria-hidden="true">🗑️</span>
                </button>
              </div>

              {expanded && (
                <div className="history-detail" id={detailId}>
                  <p className="history-message">{view.message}</p>
                  {entry.source === 'upload' && entry.fileName && (
                    <p className="history-file">File: {entry.fileName}</p>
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
                  {view.showBars && <ProbabilityBars scores={entry.result.scores} />}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
