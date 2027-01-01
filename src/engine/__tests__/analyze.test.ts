import { describe, expect, it } from 'vitest';
import { SR } from '../dsp';
import { analyzePcm, decideFromFeatures } from '../analyze';
import { bursts, makeFeatures } from './signals';

describe('analyzePcm / decideFromFeatures', () => {
  it('hening 2 detik → attention/non_cry dengan confidence 0', () => {
    const result = analyzePcm(new Float32Array(2 * SR));
    expect(result.category).toBe('attention');
    expect(result.fallbackReason).toBe('non_cry');
    expect(result.confidence).toBe(0);
    expect(result.confidenceBand).toBe('low');
    expect(result.scores).toHaveLength(5);
    expect(result.features.isCryLike).toBe(false);
  });

  it('4 burst 400 Hz → lolos gate dan terklasifikasi hungry', () => {
    const result = analyzePcm(bursts(4, 0.5, 0.25, 400, 0.3));
    expect(result.features.isCryLike).toBe(true);
    expect(result.category).toBe('hungry');
    expect(result.scores[0]?.category).toBe('hungry');
    expect(result.fallbackReason).toBeUndefined();
  });

  it('deterministik: PCM sama → hasil identik', () => {
    const pcm = bursts(4, 0.5, 0.25, 450, 0.3);
    expect(analyzePcm(pcm)).toEqual(analyzePcm(pcm));
  });

  it('sampleRate selain 16000 → throw', () => {
    expect(() => analyzePcm(new Float32Array(1000), 8000)).toThrow();
  });

  it('vektor ambigu → attention/low_confidence', () => {
    const result = decideFromFeatures(
      makeFeatures({
        f0MedianHz: 500,
        f0StdSemitones: 2.2,
        harmonicityMean: 0.6,
        spectralCentroidHz: 1400,
        rmsStdDb: 4.0,
        burstRatePerSec: 1.0,
        meanBurstDurSec: 1.2,
        burstDurCv: 0.5,
        pauseRatio: 0.2,
      }),
    );
    expect(result.category).toBe('attention');
    expect(result.fallbackReason).toBe('low_confidence');
    expect(result.confidenceBand).toBe('low');
  });

  it('vektor pain → pain, band high, confidence 0.584', () => {
    const result = decideFromFeatures(
      makeFeatures({
        f0MedianHz: 640,
        f0StdSemitones: 4.2,
        harmonicityMean: 0.5,
        spectralCentroidHz: 1800,
        rmsStdDb: 7.0,
        burstRatePerSec: 0.8,
        meanBurstDurSec: 1.9,
        burstDurCv: 0.4,
        pauseRatio: 0.1,
      }),
    );
    expect(result.category).toBe('pain');
    expect(result.confidenceBand).toBe('high');
    expect(result.confidence).toBeCloseTo(0.584, 2);
    expect(result.top2Margin).toBeCloseTo(0.76, 2);
  });

  it('vektor gas → gas dengan band low (share 0.327)', () => {
    const result = decideFromFeatures(
      makeFeatures({
        f0MedianHz: 290,
        f0StdSemitones: 1.5,
        harmonicityMean: 0.35,
        spectralCentroidHz: 650,
        rmsStdDb: 3.0,
        burstRatePerSec: 2.2,
        meanBurstDurSec: 0.2,
        burstDurCv: 0.65,
        pauseRatio: 0.25,
      }),
    );
    expect(result.category).toBe('gas');
    expect(result.confidenceBand).toBe('low');
    expect(result.confidence).toBeCloseTo(0.327, 2);
  });

  it('isCryLike false memaksa non_cry meski skor kuat', () => {
    const result = decideFromFeatures(
      makeFeatures({ isCryLike: false, f0MedianHz: 640, f0StdSemitones: 4.2, harmonicityMean: 0.5 }),
    );
    expect(result.category).toBe('attention');
    expect(result.fallbackReason).toBe('non_cry');
    expect(result.confidence).toBe(0);
  });
});
