import {
  F0_CLIP_MAX,
  F0_CLIP_MIN,
  FRAME_LEN,
  HOP_LEN,
  RMS_FLOOR_DB,
  SR,
  clamp,
  estimateF0,
  frameRmsDb,
  mean,
  median,
  spectralCentroid,
  stdPopulation,
} from './dsp';
import type { AcousticFeatures } from './types';

export const GATE_F0_MIN = 200;
export const GATE_F0_MAX = 900;
export const BURST_BRIDGE_SEC = 0.12;
export const BURST_MIN_SEC = 0.12;
export const ACTIVE_DURATION_MIN_SEC = 0.5;
export const ACTIVE_RATIO_MIN = 0.15;
export const VOICED_FRAME_RATIO_MIN = 0.25;

/** Fitur kosong (mis. audio lebih pendek dari satu frame atau hening total). */
export function emptyFeatures(analyzedDurationSec: number): AcousticFeatures {
  return {
    analyzedDurationSec,
    peakRmsDb: RMS_FLOOR_DB,
    activityThresholdDb: -50,
    activeRatio: 0,
    voicedFrameRatio: 0,
    meanRmsDb: -100,
    rmsStdDb: 0,
    f0MedianHz: null,
    f0StdSemitones: null,
    harmonicityMean: null,
    spectralCentroidHz: null,
    burstCount: 0,
    activeDurationSec: 0,
    activeSpanSec: 0,
    burstRatePerSec: 0,
    meanBurstDurSec: 0,
    burstDurCv: 0,
    pauseRatio: 0,
    isCryLike: false,
  };
}

export function isCryLikeFromFeatures(features: Omit<AcousticFeatures, 'isCryLike'>): boolean {
  return (
    features.activeDurationSec >= ACTIVE_DURATION_MIN_SEC &&
    features.activeRatio >= ACTIVE_RATIO_MIN &&
    features.voicedFrameRatio >= VOICED_FRAME_RATIO_MIN &&
    features.f0MedianHz !== null &&
    features.f0MedianHz >= GATE_F0_MIN &&
    features.f0MedianHz <= GATE_F0_MAX
  );
}

interface Burst {
  start: number; // frame aktif pertama (inklusif)
  end: number; // frame aktif terakhir (inklusif)
  dur: number; // detik
}

/**
 * Ekstraksi fitur akustik sesuai spec §9.3–§9.4.
 * @param pcm PCM mono 16 kHz (maks. 10 detik).
 */
export function extractFeatures(pcm: Float32Array): AcousticFeatures {
  const analyzedDurationSec = pcm.length / SR;
  if (pcm.length < FRAME_LEN) return emptyFeatures(analyzedDurationSec);

  const totalFrames = Math.floor((pcm.length - FRAME_LEN) / HOP_LEN) + 1;
  const rmsDb = new Float64Array(totalFrames);
  let peakRmsDb = -Infinity;
  for (let t = 0; t < totalFrames; t++) {
    const db = frameRmsDb(pcm, t * HOP_LEN, FRAME_LEN);
    rmsDb[t] = db;
    if (db > peakRmsDb) peakRmsDb = db;
  }

  const activityThresholdDb = Math.max(-50, peakRmsDb - 28);
  const active: boolean[] = new Array<boolean>(totalFrames);
  let activeCount = 0;
  for (let t = 0; t < totalFrames; t++) {
    const isActive = (rmsDb[t] as number) >= activityThresholdDb;
    active[t] = isActive;
    if (isActive) activeCount++;
  }

  const activeRms: number[] = [];
  const centroids: number[] = [];
  const f0Values: number[] = [];
  const harmonicities: number[] = [];

  for (let t = 0; t < totalFrames; t++) {
    if (!active[t]) continue;
    const start = t * HOP_LEN;
    activeRms.push(rmsDb[t] as number);
    centroids.push(spectralCentroid(pcm, start, FRAME_LEN));
    const est = estimateF0(pcm, start, FRAME_LEN);
    if (est !== null) {
      f0Values.push(clamp(est.freq, F0_CLIP_MIN, F0_CLIP_MAX));
      harmonicities.push(est.corr);
    }
  }

  // --- Segmentasi burst (runs aktif -> merge jeda < 120 ms -> buang burst < 120 ms) ---
  const runs: Array<{ start: number; end: number }> = [];
  for (let t = 0; t < totalFrames; t++) {
    if (!active[t]) continue;
    let end = t;
    while (end + 1 < totalFrames && active[end + 1]) end++;
    runs.push({ start: t, end });
    t = end;
  }

  const merged: Array<{ start: number; end: number }> = [];
  for (const run of runs) {
    const last = merged[merged.length - 1];
    if (last !== undefined) {
      const gapFrames = run.start - last.end - 1;
      const gapSec = (gapFrames * HOP_LEN) / SR;
      if (gapSec < BURST_BRIDGE_SEC) {
        last.end = run.end;
        continue;
      }
    }
    merged.push({ start: run.start, end: run.end });
  }

  const bursts: Burst[] = [];
  for (const b of merged) {
    const dur = ((b.end - b.start) * HOP_LEN) / SR + FRAME_LEN / SR;
    if (dur >= BURST_MIN_SEC) bursts.push({ start: b.start, end: b.end, dur });
  }

  const burstDurations = bursts.map((b) => b.dur);
  const burstCount = bursts.length;
  const activeDurationSec = burstDurations.reduce((a, b) => a + b, 0);
  const meanBurstDurSec = burstCount > 0 ? activeDurationSec / burstCount : 0;
  const burstDurCv = meanBurstDurSec > 0 ? stdPopulation(burstDurations) / meanBurstDurSec : 0;

  let activeSpanSec = 0;
  let burstRatePerSec = 0;
  let pauseRatio = 0;
  if (burstCount > 0) {
    const first = bursts[0] as Burst;
    const last = bursts[burstCount - 1] as Burst;
    activeSpanSec = ((last.end - first.start) * HOP_LEN) / SR + FRAME_LEN / SR;
    burstRatePerSec = activeSpanSec > 0 ? burstCount / activeSpanSec : 0;
    let gapSum = 0;
    for (let i = 1; i < burstCount; i++) {
      const prev = bursts[i - 1] as Burst;
      const cur = bursts[i] as Burst;
      const gapFrames = Math.max(0, cur.start - prev.end - 1);
      gapSum += (gapFrames * HOP_LEN) / SR;
    }
    pauseRatio = activeSpanSec > 0 ? gapSum / activeSpanSec : 0;
  }

  const base: Omit<AcousticFeatures, 'isCryLike'> = {
    analyzedDurationSec,
    peakRmsDb,
    activityThresholdDb,
    activeRatio: activeCount / totalFrames,
    voicedFrameRatio: activeCount > 0 ? f0Values.length / activeCount : 0,
    meanRmsDb: activeRms.length > 0 ? mean(activeRms) : -100,
    rmsStdDb: stdPopulation(activeRms),
    f0MedianHz: f0Values.length > 0 ? median(f0Values) : null,
    f0StdSemitones:
      f0Values.length > 0 ? stdPopulation(f0Values.map((f) => 12 * Math.log2(f / 440))) : null,
    harmonicityMean: harmonicities.length > 0 ? mean(harmonicities) : null,
    spectralCentroidHz: centroids.length > 0 ? median(centroids) : null,
    burstCount,
    activeDurationSec,
    activeSpanSec,
    burstRatePerSec,
    meanBurstDurSec,
    burstDurCv,
    pauseRatio,
  };

  return { ...base, isCryLike: isCryLikeFromFeatures(base) };
}
