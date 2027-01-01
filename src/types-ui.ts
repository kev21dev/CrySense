import type { AnalysisResult, AudioSource } from './engine/types';

/** Metadata yang dikirim panel input saat PCM siap dianalisis. */
export interface AnalyzedMeta {
  source: AudioSource;
  fileName?: string;
  /** Durasi asli input (rekaman ≤ 10 dtk; unggahan 1–15 dtk). */
  durationSec: number;
  /** Audio asli untuk pemutar ulang (tidak disimpan ke riwayat). */
  audioBlob: Blob;
}

/** Hasil analisis terakhir yang ditampilkan di ResultCard. */
export interface ResultState {
  result: AnalysisResult;
  /** Object URL audio (di-revoke saat diganti/di-reset/unmount). */
  audioUrl: string | null;
  source: AudioSource;
  fileName?: string;
  durationSec: number;
  truncated: boolean;
}

export type ViewId = 'analyze' | 'history' | 'how';
