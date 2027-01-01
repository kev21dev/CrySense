import { useRef, useState } from 'react';
import { DecodeError, decodeToMono16k, type DecodedAudio } from '../audio/decode';
import {
  AUDIO_LIMITS,
  COPY,
  isAllowedAudioFile,
  type ErrorCode,
} from '../content/categories';
import type { AnalyzedMeta } from '../types-ui';

interface UploadPanelProps {
  disabled: boolean;
  onAnalyzed: (pcm: Float32Array, meta: AnalyzedMeta) => void;
  onError: (code: ErrorCode) => void;
}

/** Panel input unggah file audio (FR-11..FR-14). */
export function UploadPanel({ disabled, onAnalyzed, onError }: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const blocked = disabled || busy;

  const handleFile = async (file: File | null | undefined): Promise<void> => {
    if (!file || busyRef.current || disabled) return;
    busyRef.current = true;
    setBusy(true);
    try {
      if (file.size > AUDIO_LIMITS.MAX_FILE_BYTES) {
        onError('file_too_large');
        return;
      }
      if (!isAllowedAudioFile(file)) {
        onError('invalid_type');
        return;
      }

      let decoded: DecodedAudio;
      try {
        decoded = await decodeToMono16k(file);
      } catch (err) {
        if (err instanceof DecodeError) {
          onError('decode');
        } else {
          console.error(err);
          onError('unknown');
        }
        return;
      }

      if (decoded.durationSec < AUDIO_LIMITS.MIN_DURATION_SEC) {
        onError('too_short');
        return;
      }
      if (decoded.durationSec > AUDIO_LIMITS.MAX_UPLOAD_DURATION_SEC) {
        onError('too_long');
        return;
      }

      onAnalyzed(decoded.pcm, {
        source: 'upload',
        fileName: file.name,
        durationSec: decoded.durationSec,
        audioBlob: file,
      });
    } catch (err) {
      console.error(err);
      onError('unknown');
    } finally {
      busyRef.current = false;
      setBusy(false);
      // FR-14: reset nilai input agar file yang sama bisa dipilih lagi.
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div
      className={`panel-inner dropzone${dragOver ? ' dropzone--over' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        if (!blocked) setDragOver(true);
      }}
      onDragLeave={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
          setDragOver(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragOver(false);
        if (blocked) return;
        void handleFile(event.dataTransfer.files?.[0]);
      }}
    >
      {busy ? (
        <p className="status-line" role="status">
          <span className="spinner" aria-hidden="true" /> {COPY.analyzing}
        </p>
      ) : (
        <>
          <input
            ref={inputRef}
            id="audio-file-input"
            className="visually-hidden"
            type="file"
            accept="audio/*"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              void handleFile(event.target.files?.[0]);
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={blocked}
            onClick={() => inputRef.current?.click()}
          >
            <span aria-hidden="true">📁</span> {COPY.uploadChoose}
          </button>
          <p className="hint drop-hint">{COPY.uploadDrop}</p>
          <p className="hint">{COPY.uploadHint}</p>
        </>
      )}
    </div>
  );
}
