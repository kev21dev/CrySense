import { describe, expect, it } from 'vitest';
import { SR } from '../dsp';
import { extractFeatures } from '../features';
import { bursts, modulatedSine, sine, vibratoSine } from './signals';

describe('extractFeatures', () => {
  it('hening 2 detik → tidak ada aktivitas, non-cry', () => {
    const f = extractFeatures(new Float32Array(2 * SR));
    expect(f.activeRatio).toBe(0);
    expect(f.f0MedianHz).toBeNull();
    expect(f.burstCount).toBe(0);
    expect(f.isCryLike).toBe(false);
  });

  it('PCM lebih pendek dari satu frame → fitur kosong, non-cry', () => {
    const f = extractFeatures(new Float32Array(100));
    expect(f.isCryLike).toBe(false);
    expect(f.f0MedianHz).toBeNull();
    expect(f.analyzedDurationSec).toBeCloseTo(100 / SR, 5);
  });

  it('sinus 400 Hz 2 detik dengan AM 2 Hz → f0 ≈ 400 Hz dan lolos gate', () => {
    const f = extractFeatures(modulatedSine(2, 400, 0.3));
    expect(f.f0MedianHz).not.toBeNull();
    expect(f.f0MedianHz ?? 0).toBeGreaterThan(390);
    expect(f.f0MedianHz ?? 0).toBeLessThan(410);
    expect(f.isCryLike).toBe(true);
    expect(f.activeRatio).toBeGreaterThan(0.9);
    expect(f.voicedFrameRatio).toBeGreaterThan(0.7);
    expect(f.harmonicityMean ?? 0).toBeGreaterThan(0.8);
  });

  it('4 burst 400 Hz (0,5 dtk) dengan jeda 0,25 dtk → segmentasi burst benar', () => {
    const f = extractFeatures(bursts(4, 0.5, 0.25, 400, 0.3));
    expect(f.burstCount).toBe(4);
    expect(f.meanBurstDurSec).toBeGreaterThan(0.45);
    expect(f.meanBurstDurSec).toBeLessThan(0.6);
    expect(f.burstDurCv).toBeLessThan(0.15);
    expect(f.pauseRatio).toBeGreaterThan(0.15);
    expect(f.pauseRatio).toBeLessThan(0.3);
    expect(f.burstRatePerSec).toBeGreaterThan(1.2);
    expect(f.burstRatePerSec).toBeLessThan(1.7);
    expect(f.isCryLike).toBe(true);
  });

  it('sinus 650 Hz dengan vibrato ±8% 3 Hz → f0 ≈ 650 Hz dan variasi nada terdeteksi', () => {
    const f = extractFeatures(vibratoSine(2, 650, 0.08, 3, 0.3));
    expect(f.f0MedianHz).not.toBeNull();
    expect(f.f0MedianHz ?? 0).toBeGreaterThan(630);
    expect(f.f0MedianHz ?? 0).toBeLessThan(670);
    expect(f.f0StdSemitones ?? 0).toBeGreaterThan(0.5);
    expect(f.isCryLike).toBe(true);
  });

  it('sinus 300 Hz pelan 2 detik → tetap terdeteksi (ambang aktivitas adaptif)', () => {
    const f = extractFeatures(sine(2, 300, 0.02));
    expect(f.isCryLike).toBe(true);
    expect(f.f0MedianHz ?? 0).toBeGreaterThan(290);
    expect(f.f0MedianHz ?? 0).toBeLessThan(310);
  });
});
