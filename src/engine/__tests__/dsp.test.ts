import { describe, expect, it } from 'vitest';
import {
  FFT_SIZE,
  FRAME_LEN,
  RMS_FLOOR_DB,
  SR,
  estimateF0,
  fft,
  frameRmsDb,
  spectralCentroid,
} from '../dsp';
import { sine, whiteNoise } from './signals';

describe('dsp', () => {
  it('FFT menemukan puncak sinus 1000 Hz di bin 64', () => {
    const re = new Float64Array(FFT_SIZE);
    const im = new Float64Array(FFT_SIZE);
    for (let n = 0; n < FFT_SIZE; n++) {
      re[n] = Math.sin((2 * Math.PI * 1000 * n) / SR);
    }
    fft(re, im);
    let bestBin = 0;
    let bestMag = -1;
    for (let i = 0; i <= FFT_SIZE / 2; i++) {
      const mag = Math.hypot(re[i] as number, im[i] as number);
      if (mag > bestMag) {
        bestMag = mag;
        bestBin = i;
      }
    }
    expect(Math.abs(bestBin - 64)).toBeLessThanOrEqual(1);
  });

  it('frameRmsDb: sinus amplitudo 1.0 ≈ -3.01 dBFS, nol = floor', () => {
    const sig = sine(0.1, 400, 1.0);
    expect(frameRmsDb(sig, 0, FRAME_LEN)).toBeCloseTo(-3.01, 1);
    const zeros = new Float32Array(FRAME_LEN);
    expect(frameRmsDb(zeros, 0, FRAME_LEN)).toBe(RMS_FLOOR_DB);
  });

  it('estimateF0: sinus 400 Hz → 400 ± 5 Hz dengan korelasi > 0.9', () => {
    const sig = sine(0.2, 400, 0.3);
    const est = estimateF0(sig, 1000, FRAME_LEN);
    expect(est).not.toBeNull();
    expect(est?.freq ?? 0).toBeGreaterThan(395);
    expect(est?.freq ?? 0).toBeLessThan(405);
    expect(est?.corr ?? 0).toBeGreaterThan(0.9);
  });

  it('estimateF0: white noise → hampir tidak ada frame voiced', () => {
    const noise = whiteNoise(0.5, 0.2, 42);
    let voiced = 0;
    let frames = 0;
    for (let start = 0; start + FRAME_LEN <= noise.length; start += 320) {
      frames++;
      if (estimateF0(noise, start, FRAME_LEN) !== null) voiced++;
    }
    expect(frames).toBeGreaterThan(10);
    expect(voiced).toBeLessThanOrEqual(2);
  });

  it('spectralCentroid: sinus 400 Hz ≈ 400 Hz', () => {
    const sig = sine(0.2, 400, 0.3);
    const c = spectralCentroid(sig, 1600, FRAME_LEN);
    expect(c).toBeGreaterThan(370);
    expect(c).toBeLessThan(430);
  });
});
