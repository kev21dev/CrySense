/**
 * Primitif DSP murni (tanpa DOM). Semua parameter mengikuti spec §9.2.
 */

export const SR = 16000;
export const FRAME_LEN = 640; // 40 ms
export const HOP_LEN = 320; // 20 ms
export const FFT_SIZE = 1024;
export const RMS_FLOOR_DB = -120;
export const F0_LAG_MIN = 16; // ~1000 Hz
export const F0_LAG_MAX = 107; // ~150 Hz
export const VOICED_CORR_MIN = 0.45;
export const OCTAVE_PEAK_RATIO = 0.85;
export const F0_CLIP_MIN = 150;
export const F0_CLIP_MAX = 1000;

export function clamp(x: number, lo: number, hi: number): number {
  if (x < lo) return lo;
  if (x > hi) return hi;
  return x;
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

export function stdPopulation(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const m = mean(values);
  let sum = 0;
  for (const v of values) sum += (v - m) * (v - m);
  return Math.sqrt(sum / values.length);
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] as number;
  return ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

export function hannWindow(n: number): Float64Array {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
  }
  return w;
}

/** FFT radix-2 in-place. Panjang re/im harus pangkat dua dan sama. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n !== im.length || (n & (n - 1)) !== 0) {
    throw new Error('fft: panjang array harus sama dan pangkat dua');
  }

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; (j & bit) !== 0; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i] as number;
      re[i] = re[j] as number;
      re[j] = tr;
      const ti = im[i] as number;
      im[i] = im[j] as number;
      im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k;
        const b = a + half;
        const xr = re[b] as number;
        const xi = im[b] as number;
        const vr = xr * cr - xi * ci;
        const vi = xr * ci + xi * cr;
        const ur = re[a] as number;
        const ui = im[a] as number;
        re[a] = ur + vr;
        im[a] = ui + vi;
        re[b] = ur - vr;
        im[b] = ui - vi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/** RMS dalam dBFS untuk frame mulai `start` sepanjang `length`. */
export function frameRmsDb(pcm: Float32Array, start: number, length: number): number {
  let sum = 0;
  for (let i = 0; i < length; i++) {
    const v = pcm[start + i] as number;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / length);
  return Math.max(RMS_FLOOR_DB, 20 * Math.log10(rms + 1e-12));
}

export interface F0Estimate {
  /** Lag (sampel) lokal maksimum terpilih sebelum interpolasi */
  lag: number;
  /** Frekuensi fundamental hasil interpolasi parabolik (Hz) */
  freq: number;
  /** Nilai autokorelasi ternormalisasi pada lag terpilih (0..1) */
  corr: number;
}

/**
 * Estimasi f0 satu frame via autokorelasi ternormalisasi (spec §9.3).
 * Mengembalikan null bila puncak korelasi < VOICED_CORR_MIN (frame tidak voiced).
 */
export function estimateF0(
  pcm: Float32Array,
  start: number,
  length: number,
  minLag: number = F0_LAG_MIN,
  maxLag: number = F0_LAG_MAX,
): F0Estimate | null {
  // Kurangi rata-rata frame
  let sum = 0;
  for (let i = 0; i < length; i++) sum += pcm[start + i] as number;
  const avg = sum / length;
  const x = new Float64Array(length);
  for (let i = 0; i < length; i++) x[i] = (pcm[start + i] as number) - avg;

  const r = new Float64Array(maxLag + 1);
  let rPeak = 0;
  for (let k = minLag; k <= maxLag; k++) {
    let num = 0;
    let e1 = 0;
    let e2 = 0;
    const limit = length - k;
    for (let n = 0; n < limit; n++) {
      const a = x[n] as number;
      const b = x[n + k] as number;
      num += a * b;
      e1 += a * a;
      e2 += b * b;
    }
    const den = Math.sqrt(e1 * e2);
    const value = den > 1e-12 ? num / den : 0;
    r[k] = value;
    if (value > rPeak) rPeak = value;
  }

  if (rPeak < VOICED_CORR_MIN) return null;

  const threshold = Math.max(VOICED_CORR_MIN, OCTAVE_PEAK_RATIO * rPeak);
  let lagBest = -1;
  for (let k = minLag; k <= maxLag; k++) {
    const val = r[k] as number;
    const isLocalMax = (k === minLag || val > (r[k - 1] as number)) && (k === maxLag || val >= (r[k + 1] as number));
    if (isLocalMax && val >= threshold) {
      lagBest = k;
      break;
    }
  }
  if (lagBest === -1) {
    // Fallback: ambil lag dengan korelasi tertinggi
    for (let k = minLag; k <= maxLag; k++) {
      if (lagBest === -1 || (r[k] as number) > (r[lagBest] as number)) lagBest = k;
    }
  }

  const r0 = r[lagBest] as number;
  let delta = 0;
  if (lagBest > minLag && lagBest < maxLag) {
    const rPrev = r[lagBest - 1] as number;
    const rNext = r[lagBest + 1] as number;
    const denom = rPrev - 2 * r0 + rNext;
    if (Math.abs(denom) > 1e-12) {
      delta = clamp((0.5 * (rPrev - rNext)) / denom, -0.5, 0.5);
    }
  }
  const lagF = Math.max(1, lagBest + delta);
  return { lag: lagBest, freq: SR / lagF, corr: r0 };
}

/** Pusat spektrum (Hz) satu frame: window Hann, zero-pad ke 1024, FFT. */
export function spectralCentroid(
  pcm: Float32Array,
  start: number,
  length: number,
  fftSize: number = FFT_SIZE,
  minHz: number = 100,
  maxHz: number = 5000,
): number {
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  for (let i = 0; i < length; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (length - 1)));
    re[i] = (pcm[start + i] as number) * w;
  }
  fft(re, im);
  let num = 0;
  let den = 0;
  for (let i = 0; i <= fftSize / 2; i++) {
    const freq = (i * SR) / fftSize;
    if (freq < minHz || freq > maxHz) continue;
    const p = (re[i] as number) * (re[i] as number) + (im[i] as number) * (im[i] as number);
    num += freq * p;
    den += p;
  }
  return den > 0 ? num / den : 0;
}
