import { describe, expect, it } from 'vitest';
import { decideFromFeatures } from '../../engine/analyze';
import { makeFeatures } from '../../engine/__tests__/signals';
import {
  COPY,
  ERROR_MESSAGES,
  isAllowedAudioFile,
  matchLabel,
  presentResult,
} from '../categories';

const HUNGRY = decideFromFeatures(
  makeFeatures({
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
);

const AMBIGU = decideFromFeatures(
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

describe('content/categories', () => {
  it('isAllowedAudioFile menerima MIME audio/* atau ekstensi yang diizinkan', () => {
    expect(isAllowedAudioFile({ type: 'audio/mpeg', name: 'tanpa-ekstensi' })).toBe(true);
    expect(isAllowedAudioFile({ type: '', name: 'REKAMAN.WAV' })).toBe(true);
    expect(isAllowedAudioFile({ type: 'application/octet-stream', name: 'suara.m4a' })).toBe(true);
    expect(isAllowedAudioFile({ type: '', name: 'a.ogg' })).toBe(true);
    expect(isAllowedAudioFile({ type: 'text/plain', name: 'catatan.txt' })).toBe(false);
    expect(isAllowedAudioFile({ type: 'image/png', name: 'foto.png' })).toBe(false);
    expect(isAllowedAudioFile({ type: '', name: 'tanpa-ekstensi' })).toBe(false);
  });

  it('presentResult untuk hasil normal', () => {
    const p = presentResult(HUNGRY);
    expect(p.label).toBe('Lapar');
    expect(p.emoji).toBe('🍼');
    expect(p.badge).toBe('Sedang (44%)');
    expect(p.message).toMatch(/Pola tangis berirama teratur/);
    expect(p.factorsHeading).toBe(COPY.resultFactors);
    expect(p.factors.length).toBeGreaterThanOrEqual(1);
    expect(p.factors.length).toBeLessThanOrEqual(3);
    expect(p.showBars).toBe(true);
    expect(p.isFallback).toBe(false);
    expect(p.fallbackReason).toBeNull();
  });

  it('presentResult untuk low_confidence dan non_cry', () => {
    const low = presentResult(AMBIGU);
    expect(low.label).toBe(COPY.fallbackTitle);
    expect(low.message).toBe(COPY.fallbackLowConfidence);
    // share = 0.52 / total skor (~1.64) ≈ 32%
    expect(low.badge).toBe('Rendah (32%)');
    expect(low.factorsHeading).toBe(COPY.resultFactorsWeak);
    expect(low.showBars).toBe(true);
    expect(low.isFallback).toBe(true);

    const non = presentResult(decideFromFeatures(makeFeatures({ isCryLike: false })));
    expect(non.label).toBe(COPY.fallbackTitle);
    expect(non.message).toBe(COPY.fallbackNonCry);
    expect(non.badge).toBeNull();
    expect(non.factors).toEqual([]);
    expect(non.factorsHeading).toBeNull();
    expect(non.showBars).toBe(false);
    expect(non.fallbackReason).toBe('non_cry');
  });

  it('matchLabel & ERROR_MESSAGES memakai format spec', () => {
    expect(matchLabel('high', 0.584)).toBe('Kecocokan pola: Tinggi (58%)');
    expect(matchLabel('medium', 0.437)).toBe('Kecocokan pola: Sedang (44%)');
    expect(matchLabel('low', 0.327)).toBe('Kecocokan pola: Rendah (33%)');
    expect(ERROR_MESSAGES.too_short).toBe('Audio terlalu pendek (minimal 1 detik).');
    expect(ERROR_MESSAGES.file_too_large).toBe('Ukuran file maksimal 20 MB.');
    expect(ERROR_MESSAGES.history_storage_failed).toBe(COPY.historyStorageFailed);
  });
});
