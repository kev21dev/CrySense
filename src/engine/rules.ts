import { clamp } from './dsp';
import type { AcousticFeatures, ClassScore, ClassifierCategoryId } from './types';

/** Urutan tetap kategori klasifikasi (juga urutan tie-break). */
export const CLASSIFIER_CATEGORIES: readonly ClassifierCategoryId[] = [
  'hungry',
  'tired',
  'discomfort',
  'pain',
  'gas',
];

// --- Helper keanggotaan (spec §9.5) ---
export function up(x: number, a: number, b: number): number {
  return clamp((x - a) / (b - a), 0, 1);
}

export function down(x: number, a: number, b: number): number {
  return 1 - up(x, a, b);
}

export function band(x: number, lo: number, hi: number, padLo: number, padHi: number): number {
  return Math.min(up(x, lo - padLo, lo), down(x, hi, hi + padHi));
}

export interface RuleIndicator {
  id: string;
  weight: number;
  evaluate: (f: AcousticFeatures) => number;
  factor: (f: AcousticFeatures) => string;
}

export interface CategoryRule {
  category: ClassifierCategoryId;
  indicators: RuleIndicator[];
}

// --- Helper format angka (locale Indonesia) ---
const fmtInt = (x: number): string => String(Math.round(x));
const fmt1 = (x: number): string => x.toFixed(1).replace('.', ',');
const fmtPct = (x: number): string => String(Math.round(x * 100));

/** Jalankan fungsi hanya jika fitur tidak null; null -> 0. */
const num = (x: number | null, fn: (v: number) => number): number => (x === null ? 0 : fn(x));

/**
 * Aturan skor default (spec §9.5). Bobot tiap kategori berjumlah 1.00.
 * Ubah ambang/bobot di sini saja; UI tidak perlu disentuh.
 */
export const RULES: CategoryRule[] = [
  {
    category: 'hungry',
    indicators: [
      {
        id: 'f0',
        weight: 0.25,
        evaluate: (f) => num(f.f0MedianHz, (v) => band(v, 320, 460, 80, 100)),
        factor: (f) => `Nada dasar sedang (≈${fmtInt(f.f0MedianHz ?? 0)} Hz)`,
      },
      {
        id: 'fv',
        weight: 0.2,
        evaluate: (f) => num(f.f0StdSemitones, (v) => down(v, 1.0, 2.5)),
        factor: (f) => `Nada relatif stabil (${fmt1(f.f0StdSemitones ?? 0)} semitone)`,
      },
      {
        id: 'cv',
        weight: 0.2,
        evaluate: (f) => down(f.burstDurCv, 0.25, 0.6),
        factor: () => 'Irama ledakan teratur',
      },
      {
        id: 'br',
        weight: 0.2,
        evaluate: (f) => band(f.burstRatePerSec, 1.0, 2.5, 0.5, 1.0),
        factor: (f) => `Ledakan berulang cepat (${fmt1(f.burstRatePerSec)}/detik)`,
      },
      {
        id: 'bd',
        weight: 0.15,
        evaluate: (f) => band(f.meanBurstDurSec, 0.25, 0.9, 0.15, 0.6),
        factor: (f) => `Ledakan singkat–sedang (≈${fmt1(f.meanBurstDurSec)} detik)`,
      },
    ],
  },
  {
    category: 'tired',
    indicators: [
      {
        id: 'f0',
        weight: 0.3,
        evaluate: (f) => num(f.f0MedianHz, (v) => down(v, 330, 430)),
        factor: (f) => `Nada dasar rendah (≈${fmtInt(f.f0MedianHz ?? 0)} Hz)`,
      },
      {
        id: 'fv',
        weight: 0.15,
        evaluate: (f) => num(f.f0StdSemitones, (v) => down(v, 1.5, 3.0)),
        factor: (f) => `Nada relatif stabil (${fmt1(f.f0StdSemitones ?? 0)} semitone)`,
      },
      {
        id: 'cen',
        weight: 0.2,
        evaluate: (f) => num(f.spectralCentroidHz, (v) => down(v, 900, 1500)),
        factor: () => 'Warna suara rendah/lembut',
      },
      {
        id: 'rv',
        weight: 0.15,
        evaluate: (f) => down(f.rmsStdDb, 2.5, 5.0),
        factor: () => 'Kekuatan suara merata',
      },
      {
        id: 'pr',
        weight: 0.2,
        evaluate: (f) => up(f.pauseRatio, 0.25, 0.5),
        factor: (f) => `Banyak jeda panjang (${fmtPct(f.pauseRatio)}%)`,
      },
    ],
  },
  {
    category: 'discomfort',
    indicators: [
      {
        id: 'f0',
        weight: 0.2,
        evaluate: (f) => num(f.f0MedianHz, (v) => band(v, 380, 540, 80, 100)),
        factor: (f) => `Nada dasar sedang (≈${fmtInt(f.f0MedianHz ?? 0)} Hz)`,
      },
      {
        id: 'fv',
        weight: 0.2,
        evaluate: (f) => num(f.f0StdSemitones, (v) => up(v, 1.5, 3.5)),
        factor: (f) => `Nada berubah-ubah (${fmt1(f.f0StdSemitones ?? 0)} semitone)`,
      },
      {
        id: 'cv',
        weight: 0.25,
        evaluate: (f) => up(f.burstDurCv, 0.4, 0.8),
        factor: () => 'Irama ledakan tidak teratur',
      },
      {
        id: 'bd',
        weight: 0.15,
        evaluate: (f) => band(f.meanBurstDurSec, 0.2, 0.8, 0.15, 0.5),
        factor: (f) => `Lama ledakan bervariasi (≈${fmt1(f.meanBurstDurSec)} detik)`,
      },
      {
        id: 'br',
        weight: 0.2,
        evaluate: (f) => band(f.burstRatePerSec, 1.2, 3.0, 0.5, 1.0),
        factor: (f) => `Ledakan sering muncul (${fmt1(f.burstRatePerSec)}/detik)`,
      },
    ],
  },
  {
    category: 'pain',
    indicators: [
      {
        id: 'f0',
        weight: 0.3,
        evaluate: (f) => num(f.f0MedianHz, (v) => up(v, 450, 600)),
        factor: (f) => `Nada dasar tinggi (≈${fmtInt(f.f0MedianHz ?? 0)} Hz)`,
      },
      {
        id: 'fv',
        weight: 0.25,
        evaluate: (f) => num(f.f0StdSemitones, (v) => up(v, 2.0, 4.0)),
        factor: (f) => `Nada sangat bervariasi (${fmt1(f.f0StdSemitones ?? 0)} semitone)`,
      },
      {
        id: 'harm',
        weight: 0.15,
        evaluate: (f) => num(f.harmonicityMean, (v) => down(v, 0.5, 0.75)),
        factor: () => 'Suara terdengar kasar/tidak murni',
      },
      {
        id: 'rv',
        weight: 0.15,
        evaluate: (f) => up(f.rmsStdDb, 3.0, 7.0),
        factor: () => 'Kekuatan suara naik-turun tajam',
      },
      {
        id: 'bd',
        weight: 0.15,
        evaluate: (f) => up(f.meanBurstDurSec, 1.0, 1.8),
        factor: (f) => `Ledakan tangis panjang (≈${fmt1(f.meanBurstDurSec)} detik)`,
      },
    ],
  },
  {
    category: 'gas',
    indicators: [
      {
        id: 'f0',
        weight: 0.25,
        evaluate: (f) => num(f.f0MedianHz, (v) => down(v, 320, 420)),
        factor: (f) => `Nada dasar rendah (≈${fmtInt(f.f0MedianHz ?? 0)} Hz)`,
      },
      {
        id: 'harm',
        weight: 0.25,
        evaluate: (f) => num(f.harmonicityMean, (v) => down(v, 0.45, 0.7)),
        factor: () => 'Suara terdengar tertahan/kasar',
      },
      {
        id: 'cen',
        weight: 0.2,
        evaluate: (f) => num(f.spectralCentroidHz, (v) => down(v, 800, 1300)),
        factor: () => 'Warna suara rendah',
      },
      {
        id: 'bd',
        weight: 0.15,
        evaluate: (f) => down(f.meanBurstDurSec, 0.35, 0.7),
        factor: (f) => `Ledakan sangat singkat (≈${fmt1(f.meanBurstDurSec)} detik)`,
      },
      {
        id: 'cv',
        weight: 0.15,
        evaluate: (f) => up(f.burstDurCv, 0.3, 0.7),
        factor: () => 'Irama ledakan tidak teratur',
      },
    ],
  },
];

export const MAX_FACTORS = 3;
export const FACTOR_MIN_VALUE = 0.5;

/**
 * Hitung skor 5 kategori lalu normalisasi menjadi share (spec §9.5–§9.6).
 * Mengembalikan 5 ClassScore terurut menurun; seri -> urutan tetap CLASSIFIER_CATEGORIES.
 */
export function scoreCategories(f: AcousticFeatures): ClassScore[] {
  const scored = RULES.map((rule) => {
    const parts = rule.indicators.map((ind) => ({
      ind,
      value: clamp(ind.evaluate(f), 0, 1),
    }));
    const score = parts.reduce((acc, p) => acc + p.ind.weight * p.value, 0);
    const factors = parts
      .filter((p) => p.value >= FACTOR_MIN_VALUE)
      .sort((a, b) => b.ind.weight * b.value - a.ind.weight * a.value)
      .slice(0, MAX_FACTORS)
      .map((p) => p.ind.factor(f));
    return { category: rule.category, score, share: 0, factors };
  });

  const sumScore = scored.reduce((acc, s) => acc + s.score, 0);
  if (sumScore > 0) {
    for (const s of scored) s.share = s.score / sumScore;
  }

  const order = CLASSIFIER_CATEGORIES;
  scored.sort((a, b) => b.score - a.score || order.indexOf(a.category) - order.indexOf(b.category));
  return scored;
}
