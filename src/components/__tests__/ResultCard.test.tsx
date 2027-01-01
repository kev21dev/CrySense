// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decideFromFeatures } from '../../engine/analyze';
import { makeFeatures } from '../../engine/__tests__/signals';
import type { AnalysisResult } from '../../engine/types';
import type { ResultState } from '../../types-ui';
import { ResultCard } from '../ResultCard';

afterEach(cleanup);

const HUNGRY: AnalysisResult = decideFromFeatures(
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

const AMBIGU: AnalysisResult = decideFromFeatures(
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

const NON_CRY: AnalysisResult = decideFromFeatures(makeFeatures({ isCryLike: false }));

function state(result: AnalysisResult, overrides: Partial<ResultState> = {}): ResultState {
  return {
    result,
    audioUrl: null,
    source: 'record',
    durationSec: 3,
    truncated: false,
    ...overrides,
  };
}

describe('ResultCard', () => {
  it('hasil normal menampilkan label, badge, deskripsi, faktor, bar 5 kategori, tombol, disclaimer', async () => {
    const onAgain = vi.fn();
    render(<ResultCard resultState={state(HUNGRY)} onAgain={onAgain} />);

    expect(screen.getByRole('heading', { name: 'Hasil analisis' })).toBeInTheDocument();
    expect(screen.getAllByText('Lapar').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Kecocokan pola:')).toBeInTheDocument();
    expect(screen.getByText('Sedang (44%)')).toHaveClass('badge--medium');
    expect(screen.getByText(/Pola tangis berirama teratur/)).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Faktor pendukung' })).toBeInTheDocument();
    const factors = screen.getAllByRole('listitem').filter((li) => li.closest('.factor-list'));
    expect(factors.length).toBeGreaterThanOrEqual(1);
    expect(factors.length).toBeLessThanOrEqual(3);

    expect(screen.getByRole('heading', { name: 'Kemiripan dengan tiap kategori' })).toBeInTheDocument();
    for (const label of ['Lapar', 'Kantuk', 'Tidak nyaman', 'Sakit perut', 'Perlu sendawa / gas']) {
      expect(screen.getAllByText(label).length).toBeGreaterThanOrEqual(1);
    }

    expect(
      screen.getByText(/Hasil ini adalah estimasi berbasis pola akustik, bukan diagnosis medis/),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Analisis ulang' }));
    expect(onAgain).toHaveBeenCalledTimes(1);
  });

  it('menampilkan pemutar audio + catatan pemotongan bila audioUrl ada dan truncated', () => {
    const { container } = render(
      <ResultCard
        resultState={state(HUNGRY, { audioUrl: 'blob:contoh', truncated: true, source: 'upload', fileName: 'a.wav' })}
        onAgain={() => undefined}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Audio yang dianalisis' })).toBeInTheDocument();
    const audio = container.querySelector('audio');
    expect(audio).not.toBeNull();
    expect(audio?.getAttribute('src')).toBe('blob:contoh');
    expect(screen.getByText('Hanya 10 detik pertama yang dianalisis.')).toBeInTheDocument();
  });

  it('fallback low_confidence: judul fallback, pesan, faktor "belum cukup kuat", bar tetap tampil, badge Rendah', () => {
    expect(AMBIGU.category).toBe('attention');
    expect(AMBIGU.fallbackReason).toBe('low_confidence');
    render(<ResultCard resultState={state(AMBIGU)} onAgain={() => undefined} />);

    expect(screen.getAllByText('Butuh perhatian / belum yakin').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(/Pola tangisan belum cocok kuat dengan satu arti tertentu/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Faktor yang paling menonjol (belum cukup kuat)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Kemiripan dengan tiap kategori' })).toBeInTheDocument();
    expect(screen.getByText(/^Rendah \(\d+%\)$/)).toHaveClass('badge--low');
    expect(screen.queryByText(/^Tinggi \(|^Sedang \(/)).not.toBeInTheDocument();
  });

  it('fallback non_cry: tanpa bar dan tanpa faktor, menampilkan pesan + saran', () => {
    expect(NON_CRY.fallbackReason).toBe('non_cry');
    render(<ResultCard resultState={state(NON_CRY)} onAgain={() => undefined} />);

    expect(screen.getAllByText('Butuh perhatian / belum yakin').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Suara tangisan tidak terdeteksi dengan jelas/)).toBeInTheDocument();
    expect(
      screen.getByText('Coba rekam ulang lebih dekat ke bayi saat tangis terdengar jelas.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Kemiripan dengan tiap kategori' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Faktor pendukung' })).not.toBeInTheDocument();
    expect(screen.queryByText('Kecocokan pola:')).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
