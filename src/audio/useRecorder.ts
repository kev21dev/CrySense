import { useCallback, useEffect, useRef, useState } from 'react';
import { AUDIO_LIMITS, type ErrorCode } from '../content/categories';

export type RecorderStatus = 'idle' | 'requesting' | 'recording';

export interface RecorderCallbacks {
  /** Dipanggil setelah MediaRecorder berhenti normal (bukan cancel). */
  onComplete: (blob: Blob, durationSec: number) => void;
  onError: (code: ErrorCode) => void;
}

/** Urutan kandidat mimeType MediaRecorder (FR-09). */
export const MIME_CANDIDATES: readonly string[] = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

export const MAX_RECORD_SEC = AUDIO_LIMITS.MAX_RECORD_DURATION_SEC;

export function isRecorderSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  );
}

/** Pilih mimeType pertama yang didukung browser; undefined = pakai default browser. */
export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  for (const mime of MIME_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // lanjut ke kandidat berikutnya
    }
  }
  return undefined;
}

function mapGetUserMediaError(err: unknown): ErrorCode {
  const name = typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
    return 'mic_denied';
  }
  if (name === 'NotFoundError' || name === 'NotReadableError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') {
    return 'mic_unavailable';
  }
  return 'unknown';
}

/**
 * Hook perekam mikrofon (FR-05..FR-10, FR-17).
 * - Auto-stop tepat 10 detik.
 * - Semua track & AudioContext dilepas saat stop / batal / error / unmount.
 */
export function useRecorder(callbacks: RecorderCallbacks): {
  status: RecorderStatus;
  elapsedSec: number;
  level: number;
  errorCode: ErrorCode | null;
  start: () => void;
  stop: () => void;
  cancel: () => void;
  supported: boolean;
} {
  const cbRef = useRef(callbacks);
  cbRef.current = callbacks;

  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [level, setLevel] = useState(0);
  const [errorCode, setErrorCode] = useState<ErrorCode | null>(null);
  const [supported, setSupported] = useState<boolean>(() => isRecorderSupported());

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelAnalyserRef = useRef<AnalyserNode | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef(0);
  const cancelledRef = useRef(false);
  const finishingRef = useRef(false);
  const generationRef = useRef(0);
  const mountedRef = useRef(true);

  const cleanup = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // abaikan
        }
      }
    }
    levelAnalyserRef.current = null;
    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (ctx) {
      void ctx.close().catch(() => undefined);
    }
    recorderRef.current = null;
  }, []);

  /** Hentikan recorder tanpa memicu onComplete (dipakai cancel/unmount). */
  const abortInternal = useCallback(() => {
    generationRef.current++;
    cancelledRef.current = true;
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // abaikan
      }
    }
    chunksRef.current = [];
    cleanup();
    if (mountedRef.current) {
      setStatus('idle');
      setElapsedSec(0);
      setLevel(0);
    }
  }, [cleanup]);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || finishingRef.current) return;
    finishingRef.current = true;
    try {
      if (recorder.state !== 'inactive') recorder.stop();
    } catch {
      // recorder sudah berhenti; biarkan onstop menangani
    }
  }, []);

  const cancel = useCallback(() => {
    abortInternal();
  }, [abortInternal]);

  const start = useCallback(() => {
    if (!isRecorderSupported()) {
      setSupported(false);
      setErrorCode('record_unsupported');
      cbRef.current.onError('record_unsupported');
      return;
    }
    if (recorderRef.current || streamRef.current) return; // sudah berjalan

    const gen = ++generationRef.current;
    cancelledRef.current = false;
    finishingRef.current = false;
    chunksRef.current = [];
    setErrorCode(null);
    setElapsedSec(0);
    setLevel(0);
    setStatus('requesting');

    const constraints: MediaStreamConstraints = {
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    };

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((stream) => {
        if (gen !== generationRef.current || !mountedRef.current) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;

        // Level meter via AnalyserNode (opsional; kegagalan tidak menggagalkan rekaman)
        try {
          const AudioCtx =
            window.AudioContext ??
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 1024;
            source.connect(analyser);
            void ctx.resume().catch(() => undefined);
            levelAnalyserRef.current = analyser;
          }
        } catch {
          levelAnalyserRef.current = null;
        }

        let recorder: MediaRecorder;
        try {
          const mime = pickMimeType();
          recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        } catch {
          cleanup();
          if (mountedRef.current) {
            setStatus('idle');
            setErrorCode('record_unsupported');
          }
          cbRef.current.onError('record_unsupported');
          return;
        }

        recorderRef.current = recorder;
        recorder.ondataavailable = (event: BlobEvent) => {
          if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
        };
        recorder.onerror = () => {
          cancelledRef.current = true;
          cleanup();
          if (mountedRef.current) {
            setStatus('idle');
            setElapsedSec(0);
            setLevel(0);
            setErrorCode('unknown');
          }
          cbRef.current.onError('unknown');
        };
        recorder.onstop = () => {
          const wasCancelled = cancelledRef.current;
          const chunks = chunksRef.current;
          const elapsed = Math.min(MAX_RECORD_SEC, (Date.now() - startTimeRef.current) / 1000);
          const mime = recorder.mimeType || 'audio/webm';
          cleanup();
          finishingRef.current = false;
          if (wasCancelled) return;
          if (mountedRef.current) {
            setStatus('idle');
            setElapsedSec(0);
            setLevel(0);
          }
          const blob = new Blob(chunks, { type: mime });
          cbRef.current.onComplete(blob, elapsed);
        };

        startTimeRef.current = Date.now();
        try {
          recorder.start(250);
        } catch {
          cleanup();
          if (mountedRef.current) setStatus('idle');
          setErrorCode('record_unsupported');
          cbRef.current.onError('record_unsupported');
          return;
        }
        setStatus('recording');

        if (timerRef.current !== null) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
          const elapsed = Math.min(MAX_RECORD_SEC, (Date.now() - startTimeRef.current) / 1000);
          if (!mountedRef.current) return;
          setElapsedSec(elapsed);
          const analyser = levelAnalyserRef.current;
          if (analyser) {
            const data = new Float32Array(analyser.fftSize);
            analyser.getFloatTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) {
              const v = data[i] as number;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / data.length);
            setLevel(Math.min(1, rms * 4));
          }
          if (elapsed >= MAX_RECORD_SEC) stop();
        }, 100);
      })
      .catch((err: unknown) => {
        if (gen !== generationRef.current) return;
        cleanup();
        const code = mapGetUserMediaError(err);
        if (mountedRef.current) {
          setStatus('idle');
          setErrorCode(code);
        }
        cbRef.current.onError(code);
      });
  }, [cleanup, stop]);

  useEffect(() => {
    mountedRef.current = true;
    setSupported(isRecorderSupported());
    return () => {
      mountedRef.current = false;
      levelAnalyserRef.current = null;
      abortInternal();
    };
  }, [abortInternal]);

  return { status, elapsedSec, level, errorCode, start, stop, cancel, supported };
}
