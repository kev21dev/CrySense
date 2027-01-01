import { SR } from './dsp';
import { extractFeatures } from './features';
import { scoreCategories } from './rules';
import type { AcousticFeatures, AnalysisResult, ConfidenceBand } from './types';

export const FALLBACK_TOP_SCORE_MIN = 0.55;
export const FALLBACK_SHARE_MIN = 0.3;
export const FALLBACK_MARGIN_MIN = 0.1;
export const BAND_HIGH_MIN = 0.45;
export const BAND_MEDIUM_MIN = 0.35;

/** Keputusan akhir dari fitur yang sudah dihitung (spec §9.6–§9.7). */
export function decideFromFeatures(features: AcousticFeatures): AnalysisResult {
  const scores = scoreCategories(features);
  const top = scores[0];
  const second = scores[1];
  if (top === undefined || second === undefined) {
    throw new Error('analyzePcm: skor kategori tidak lengkap');
  }
  const top2Margin = top.score - second.score;

  if (!features.isCryLike) {
    return {
      category: 'attention',
      fallbackReason: 'non_cry',
      confidence: 0,
      confidenceBand: 'low',
      scores,
      top2Margin,
      features,
    };
  }

  if (
    top.score < FALLBACK_TOP_SCORE_MIN ||
    top.share < FALLBACK_SHARE_MIN ||
    top2Margin < FALLBACK_MARGIN_MIN
  ) {
    return {
      category: 'attention',
      fallbackReason: 'low_confidence',
      confidence: top.share,
      confidenceBand: 'low',
      scores,
      top2Margin,
      features,
    };
  }

  const confidenceBand: ConfidenceBand =
    top.share >= BAND_HIGH_MIN ? 'high' : top.share >= BAND_MEDIUM_MIN ? 'medium' : 'low';

  return {
    category: top.category,
    confidence: top.share,
    confidenceBand,
    scores,
    top2Margin,
    features,
  };
}

/**
 * Orkestrator analisis rule-based (spec §9.7).
 * @param pcm PCM mono 16 kHz (maks. 10 detik).
 * @param sampleRate wajib 16000.
 */
export function analyzePcm(pcm: Float32Array, sampleRate: number = SR): AnalysisResult {
  if (sampleRate !== SR) {
    throw new Error(`analyzePcm: sampleRate harus ${SR} Hz, diterima ${sampleRate}`);
  }
  return decideFromFeatures(extractFeatures(pcm));
}
