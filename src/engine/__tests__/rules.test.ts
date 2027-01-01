import { describe, expect, it } from 'vitest';
import { CLASSIFIER_CATEGORIES, RULES, scoreCategories } from '../rules';
import { makeFeatures } from './signals';

/** Vektor prototipe spec §9.8. */
const PROTOTYPES = {
  pain: makeFeatures({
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
  hungry: makeFeatures({
    f0MedianHz: 400,
    f0StdSemitones: 0.8,
    harmonicityMean: 0.75,
    spectralCentroidHz: 1100,
    rmsStdDb: 2.0,
    burstRatePerSec: 1.6,
    meanBurstDurSec: 0.5,
    burstDurCv: 0.22,
    pauseRatio: 0.15,
  }),
  tired: makeFeatures({
    f0MedianHz: 290,
    f0StdSemitones: 1.2,
    harmonicityMean: 0.7,
    spectralCentroidHz: 800,
    rmsStdDb: 2.0,
    burstRatePerSec: 0.7,
    meanBurstDurSec: 0.9,
    burstDurCv: 0.4,
    pauseRatio: 0.45,
  }),
  discomfort: makeFeatures({
    f0MedianHz: 470,
    f0StdSemitones: 3.2,
    harmonicityMean: 0.6,
    spectralCentroidHz: 1200,
    rmsStdDb: 4.0,
    burstRatePerSec: 2.0,
    meanBurstDurSec: 0.5,
    burstDurCv: 0.7,
    pauseRatio: 0.3,
  }),
  gas: makeFeatures({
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
  ambigu: makeFeatures({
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
} as const;

const EXPECTED = {
  pain: { score: 1.0, share: 0.584, band: 'high' },
  hungry: { score: 1.0, share: 0.437, band: 'medium' },
  tired: { score: 0.96, share: 0.423, band: 'medium' },
  discomfort: { score: 0.907, share: 0.382, band: 'medium' },
  gas: { score: 0.98, share: 0.327, band: 'low' },
} as const;

describe('rules', () => {
  it('setiap kategori punya tepat 5 indikator dan total bobot 1.00', () => {
    expect(RULES.map((r) => r.category)).toEqual([...CLASSIFIER_CATEGORIES]);
    expect(RULES).toHaveLength(5);
    for (const rule of RULES) {
      expect(rule.indicators).toHaveLength(5);
      const total = rule.indicators.reduce((a, ind) => a + ind.weight, 0);
      expect(total).toBeCloseTo(1.0, 9);
    }
  });

  it.each(['pain', 'hungry', 'tired', 'discomfort', 'gas'] as const)(
    'prototipe %s → kategori benar dengan skor & share sesuai spec',
    (name) => {
      const scores = scoreCategories(PROTOTYPES[name]);
      expect(scores).toHaveLength(5);
      expect(scores[0]?.category).toBe(name);
      expect(scores[0]?.score ?? 0).toBeCloseTo(EXPECTED[name].score, 2);
      expect(scores[0]?.share ?? 0).toBeCloseTo(EXPECTED[name].share, 2);
      const totalShare = scores.reduce((a, s) => a + s.share, 0);
      expect(totalShare).toBeCloseTo(1, 9);
      // terurut menurun
      for (let i = 1; i < scores.length; i++) {
        expect((scores[i - 1] as { score: number }).score).toBeGreaterThanOrEqual(
          (scores[i] as { score: number }).score,
        );
      }
      const factors = scores[0]?.factors ?? [];
      expect(factors.length).toBeGreaterThanOrEqual(1);
      expect(factors.length).toBeLessThanOrEqual(3);
      for (const factor of factors) expect(factor.length).toBeGreaterThan(3);
    },
  );

  it('prototipe ambigu → skor teratas 0.52 (< 0.55)', () => {
    const scores = scoreCategories(PROTOTYPES.ambigu);
    expect(scores[0]?.score ?? 0).toBeCloseTo(0.52, 2);
    expect(scores[0]?.score ?? 0).toBeLessThan(0.55);
  });

  it('faktor pendukung dalam bahasa Indonesia', () => {
    const scores = scoreCategories(PROTOTYPES.pain);
    expect(scores[0]?.factors).toContain('Nada dasar tinggi (≈640 Hz)');
    expect(scores[0]?.factors.join(' ')).toMatch(/Nada|Ledakan|Suara|Kekuatan/);
  });

  it('fitur null tidak membuat skor NaN', () => {
    const scores = scoreCategories(
      makeFeatures({ f0MedianHz: null, f0StdSemitones: null, harmonicityMean: null, spectralCentroidHz: null }),
    );
    for (const s of scores) {
      expect(Number.isFinite(s.score)).toBe(true);
      expect(Number.isFinite(s.share)).toBe(true);
    }
  });
});
