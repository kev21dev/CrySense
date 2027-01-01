export type ClassifierCategoryId = 'hungry' | 'tired' | 'discomfort' | 'pain' | 'gas';
export type CategoryId = ClassifierCategoryId | 'attention';
export type FallbackReason = 'non_cry' | 'low_confidence';
export type ConfidenceBand = 'high' | 'medium' | 'low';
export type AudioSource = 'record' | 'upload';

export interface AcousticFeatures {
  analyzedDurationSec: number;
  peakRmsDb: number;
  activityThresholdDb: number;
  activeRatio: number;
  voicedFrameRatio: number;
  meanRmsDb: number;
  rmsStdDb: number;
  f0MedianHz: number | null;
  f0StdSemitones: number | null;
  harmonicityMean: number | null;
  spectralCentroidHz: number | null;
  burstCount: number;
  activeDurationSec: number;
  activeSpanSec: number;
  burstRatePerSec: number;
  meanBurstDurSec: number;
  burstDurCv: number;
  pauseRatio: number;
  isCryLike: boolean;
}

export interface ClassScore {
  category: ClassifierCategoryId;
  /** Kekuatan bukti mentah 0..1 */
  score: number;
  /** Porsi skor terhadap total skor 5 kategori, 0..1 (Σ share = 1, atau 0 semua bila total skor 0) */
  share: number;
  /** Maksimal 3 faktor pendukung dalam bahasa Indonesia */
  factors: string[];
}

export interface AnalysisResult {
  category: CategoryId;
  /** Hanya ada jika category === 'attention' */
  fallbackReason?: FallbackReason;
  /** Share kategori teratas (0..1); 0 untuk non_cry */
  confidence: number;
  confidenceBand: ConfidenceBand;
  /** 5 kategori, terurut menurun berdasarkan score */
  scores: ClassScore[];
  top2Margin: number;
  features: AcousticFeatures;
}

export interface HistoryEntry {
  id: string;
  /** ISO 8601 */
  createdAt: string;
  source: AudioSource;
  /** Hanya untuk source === 'upload' */
  fileName?: string;
  /** Durasi asli input dalam detik (1–15 detik; rekaman ≤ 10 detik) */
  durationSec: number;
  result: AnalysisResult;
}
