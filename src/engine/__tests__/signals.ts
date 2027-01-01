import { SR } from '../dsp';
import type { AcousticFeatures } from '../types';

/** Sinus murni; `shape(i, t)` opsional untuk modulasi amplitudo. */
export function sine(
  durationSec: number,
  freq: number,
  amplitude = 0.3,
  shape?: (i: number, t: number) => number,
): Float32Array {
  const n = Math.round(durationSec * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const mod = shape ? shape(i, t) : 1;
    out[i] = amplitude * mod * Math.sin(2 * Math.PI * freq * t);
  }
  return out;
}

/** Sinus dengan amplitudo berfluktuasi (AM 2 Hz) agar level tidak konstan. */
export function modulatedSine(durationSec: number, freq: number, amplitude = 0.3): Float32Array {
  return sine(durationSec, freq, amplitude, (_i, t) => 0.7 + 0.3 * Math.sin(2 * Math.PI * 2 * t));
}

/** Sinus dengan vibrato: freq(t) = freq * (1 + depth * sin(2π vibratoHz t)). */
export function vibratoSine(
  durationSec: number,
  freq: number,
  depth = 0.08,
  vibratoHz = 3,
  amplitude = 0.3,
): Float32Array {
  const n = Math.round(durationSec * SR);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = freq * (1 + depth * Math.sin(2 * Math.PI * vibratoHz * t));
    phase += (2 * Math.PI * f) / SR;
    out[i] = amplitude * Math.sin(phase);
  }
  return out;
}

/** Deretan burst: `count` ledakan `burstSec` dengan jeda `gapSec`. */
export function bursts(
  count: number,
  burstSec: number,
  gapSec: number,
  freq: number,
  amplitude = 0.3,
): Float32Array {
  const burstSamples = Math.round(burstSec * SR);
  const gapSamples = Math.round(gapSec * SR);
  const total = count * burstSamples + (count - 1) * gapSamples;
  const out = new Float32Array(total);
  for (let b = 0; b < count; b++) {
    const offset = b * (burstSamples + gapSamples);
    for (let i = 0; i < burstSamples; i++) {
      out[offset + i] = amplitude * Math.sin((2 * Math.PI * freq * i) / SR);
    }
  }
  return out;
}

/** Noise putih deterministik (LCG). */
export function whiteNoise(durationSec: number, amplitude = 0.2, seed = 12345): Float32Array {
  const n = Math.round(durationSec * SR);
  const out = new Float32Array(n);
  let state = seed >>> 0;
  for (let i = 0; i < n; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    out[i] = amplitude * ((state / 0xffffffff) * 2 - 1);
  }
  return out;
}

/** Fitur netral untuk tes aturan; override sebagian sesuai kebutuhan. */
export function makeFeatures(overrides: Partial<AcousticFeatures> = {}): AcousticFeatures {
  return {
    analyzedDurationSec: 3,
    peakRmsDb: -10,
    activityThresholdDb: -38,
    activeRatio: 0.7,
    voicedFrameRatio: 0.8,
    meanRmsDb: -18,
    rmsStdDb: 2,
    f0MedianHz: 400,
    f0StdSemitones: 1,
    harmonicityMean: 0.8,
    spectralCentroidHz: 1000,
    burstCount: 4,
    activeDurationSec: 2,
    activeSpanSec: 3,
    burstRatePerSec: 1.3,
    meanBurstDurSec: 0.5,
    burstDurCv: 0.3,
    pauseRatio: 0.2,
    isCryLike: true,
    ...overrides,
  };
}
