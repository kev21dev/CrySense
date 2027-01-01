import { useEffect, useRef, useState } from 'react';
import { COPY, ERROR_MESSAGES, type ErrorCode } from '../content/categories';
import type { AnalyzedMeta, ResultState } from '../types-ui';
import { RecorderPanel } from './RecorderPanel';
import { ResultCard } from './ResultCard';
import { UploadPanel } from './UploadPanel';

type InputMode = 'record' | 'upload';

interface AnalyzeViewProps {
  status: 'idle' | 'analyzing';
  errorCode: ErrorCode | null;
  storageFailed: boolean;
  resultState: ResultState | null;
  focusSignal: number;
  onAnalyzed: (pcm: Float32Array, meta: AnalyzedMeta) => void;
  onError: (code: ErrorCode) => void;
  onAgain: () => void;
}

/** Tab Analisis: toggle mode + panel input + banner error + ResultCard. */
export function AnalyzeView({
  status,
  errorCode,
  storageFailed,
  resultState,
  focusSignal,
  onAnalyzed,
  onError,
  onAgain,
}: AnalyzeViewProps) {
  const [mode, setMode] = useState<InputMode>('record');
  const [micActive, setMicActive] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const firstFocus = useRef(true);

  useEffect(() => {
    if (firstFocus.current) {
      firstFocus.current = false;
      return;
    }
    if (focusSignal > 0) panelRef.current?.focus();
  }, [focusSignal]);

  const analyzing = status === 'analyzing';
  const modeLocked = analyzing || micActive;

  return (
    <div className="stack">
      <div className="mode-toggle" role="group" aria-label="Mode input">
        <button
          type="button"
          className={`mode-btn${mode === 'record' ? ' mode-btn--active' : ''}`}
          aria-pressed={mode === 'record'}
          disabled={modeLocked}
          onClick={() => setMode('record')}
        >
          <span aria-hidden="true">🎙️</span> {COPY.modeRecord}
        </button>
        <button
          type="button"
          className={`mode-btn${mode === 'upload' ? ' mode-btn--active' : ''}`}
          aria-pressed={mode === 'upload'}
          disabled={modeLocked}
          onClick={() => setMode('upload')}
        >
          <span aria-hidden="true">📁</span> {COPY.modeUpload}
        </button>
      </div>

      <section
        ref={panelRef}
        id="input-panel"
        className="card input-panel"
        aria-label={mode === 'record' ? 'Panel rekaman' : 'Panel unggah'}
        tabIndex={-1}
      >
        {mode === 'record' ? (
          <RecorderPanel
            disabled={analyzing}
            onAnalyzed={onAnalyzed}
            onError={onError}
            onRecordingChange={setMicActive}
          />
        ) : (
          <UploadPanel disabled={analyzing} onAnalyzed={onAnalyzed} onError={onError} />
        )}

        {errorCode !== null && (
          <p className="banner banner-error" role="alert">
            <span aria-hidden="true">⚠️</span> {ERROR_MESSAGES[errorCode]}
          </p>
        )}

        {analyzing && (
          <p className="status-line" role="status">
            <span className="spinner" aria-hidden="true" /> {COPY.analyzing}
          </p>
        )}
      </section>

      {storageFailed && (
        <p className="banner banner-warning" role="alert">
          <span aria-hidden="true">💾</span> {ERROR_MESSAGES.history_storage_failed}
        </p>
      )}

      {resultState !== null && <ResultCard resultState={resultState} onAgain={onAgain} />}
    </div>
  );
}
