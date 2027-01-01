import { useEffect, useState } from 'react';
import { DecodeError, decodeToMono16k } from '../audio/decode';
import { useRecorder } from '../audio/useRecorder';
import { AUDIO_LIMITS, COPY, ERROR_MESSAGES, type ErrorCode } from '../content/categories';
import type { AnalyzedMeta } from '../types-ui';
import { LevelMeter } from './LevelMeter';

interface RecorderPanelProps {
  /** true saat App sedang menganalisis. */
  disabled: boolean;
  onAnalyzed: (pcm: Float32Array, meta: AnalyzedMeta) => void;
  onError: (code: ErrorCode) => void;
  /** Diberi tahu saat mikrofon aktif (permintaan izin / merekam). */
  onRecordingChange?: (active: boolean) => void;
}

/** Panel input rekaman mikrofon (FR-05..FR-10). */
export function RecorderPanel({ disabled, onAnalyzed, onError, onRecordingChange }: RecorderPanelProps) {
  const [decoding, setDecoding] = useState(false);

  const { status, elapsedSec, level, start, stop, cancel, supported } = useRecorder({
    onComplete: (blob, durationSec) => {
      if (durationSec < AUDIO_LIMITS.MIN_DURATION_SEC) {
        onError('too_short');
        return;
      }
      setDecoding(true);
      decodeToMono16k(blob)
        .then((decoded) => {
          onAnalyzed(decoded.pcm, { source: 'record', durationSec, audioBlob: blob });
        })
        .catch((err: unknown) => {
          if (err instanceof DecodeError) {
            onError('decode');
          } else {
            console.error(err);
            onError('unknown');
          }
        })
        .finally(() => setDecoding(false));
    },
    onError,
  });

  const recordingActive = status === 'recording' || status === 'requesting';

  useEffect(() => {
    onRecordingChange?.(recordingActive);
  }, [recordingActive, onRecordingChange]);

  if (!supported) {
    return (
      <div className="panel-inner">
        <button type="button" className="btn btn-primary btn-record" disabled>
          <span aria-hidden="true">🎙️</span> {COPY.recordStart}
        </button>
        <p className="error-inline" role="alert">
          {ERROR_MESSAGES.record_unsupported}
        </p>
      </div>
    );
  }

  const busy = disabled || decoding;

  if (status === 'recording') {
    return (
      <div className="panel-inner">
        <p className="timer" aria-label={`Durasi rekaman ${elapsedSec.toFixed(1)} dari 10 detik`}>
          <span aria-hidden="true" className="rec-dot" /> {elapsedSec.toFixed(1)} / 10.0 dtk
        </p>
        <LevelMeter level={level} />
        <div className="button-row">
          <button type="button" className="btn btn-primary" onClick={stop}>
            {COPY.recordStop}
          </button>
          <button type="button" className="btn btn-secondary" onClick={cancel}>
            {COPY.recordCancel}
          </button>
        </div>
      </div>
    );
  }

  if (decoding) {
    return (
      <div className="panel-inner">
        <p className="status-line" role="status">
          <span className="spinner" aria-hidden="true" /> {COPY.analyzing}
        </p>
      </div>
    );
  }

  const requesting = status === 'requesting';

  return (
    <div className="panel-inner">
      <button
        type="button"
        className="btn btn-primary btn-record"
        onClick={start}
        disabled={busy || requesting}
      >
        <span aria-hidden="true">🎙️</span> {requesting ? COPY.recordRequesting : COPY.recordStart}
      </button>
      {requesting && (
        <div className="button-row">
          <button type="button" className="btn btn-secondary" onClick={cancel}>
            {COPY.recordCancel}
          </button>
        </div>
      )}
      <p className="hint">{COPY.recordHint}</p>
    </div>
  );
}
