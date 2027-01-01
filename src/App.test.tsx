// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { decideFromFeatures } from './engine/analyze';
import { makeFeatures } from './engine/__tests__/signals';
import type { HistoryEntry } from './engine/types';
import { HISTORY_KEY, loadHistory } from './storage/history';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(cleanup);

function seedEntry(overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    id: 'seed-1',
    createdAt: '2026-01-01T10:00:00.000Z',
    source: 'upload',
    fileName: 'tangis.wav',
    durationSec: 6,
    result: decideFromFeatures(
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
    ),
    ...overrides,
  };
}

describe('App', () => {
  it('menampilkan header, 3 tab, disclaimer footer, dan berpindah tab', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('CrySense')).toBeInTheDocument();
    expect(screen.getByText('Estimasi arti tangisan bayi dari pola suara')).toBeInTheDocument();

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Analisis', 'Riwayat', 'Cara Kerja']);
    expect(screen.getByRole('tab', { name: 'Analisis' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Estimasi berbasis pola akustik, bukan diagnosis medis.')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Riwayat' }));
    expect(screen.getByRole('tab', { name: 'Riwayat' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Riwayat analisis')).toBeInTheDocument();
    expect(screen.getByText('Belum ada riwayat analisis.')).toBeInTheDocument();
    expect(screen.getByText('Estimasi berbasis pola akustik, bukan diagnosis medis.')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Cara Kerja' }));
    expect(screen.getByRole('heading', { name: 'Cara kerja' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fitur yang dihitung' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Keterbatasan' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Privasi' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Disclaimer' })).toBeInTheDocument();
    expect(screen.getByText(/tidak ada yang dikirim ke server/)).toBeInTheDocument();
    expect(screen.getByText(/belum diuji secara klinis/)).toBeInTheDocument();
    expect(screen.getByText(/Riwayat hanya menyimpan ringkasan hasil/)).toBeInTheDocument();
    expect(screen.getByText('Estimasi berbasis pola akustik, bukan diagnosis medis.')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Analisis' }));
    expect(screen.getByRole('button', { name: /Mulai merekam/ })).toBeInTheDocument();
    // jsdom tidak menyediakan MediaRecorder → panel rekam nonaktif + pesan record_unsupported, unggah tetap bisa
    expect(screen.getByRole('button', { name: /Mulai merekam/ })).toBeDisabled();
    expect(
      screen.getByText('Perekam suara tidak didukung di browser ini. Gunakan fitur unggah audio.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unggah' }));
    expect(screen.getByRole('button', { name: 'Pilih file audio' })).toBeEnabled();
  });

  it('tab Riwayat menampilkan entri dari localStorage, detail melebar, hapus satu, hapus semua dengan konfirmasi', async () => {
    const user = userEvent.setup();
    const hungryEntry = seedEntry();
    const nonCryEntry: HistoryEntry = {
      id: 'seed-2',
      createdAt: '2026-01-02T11:30:00.000Z',
      source: 'record',
      durationSec: 4,
      result: decideFromFeatures(makeFeatures({ isCryLike: false })),
    };
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify([nonCryEntry, hungryEntry]));

    render(<App />);
    await user.click(screen.getByRole('tab', { name: 'Riwayat' }));

    expect(screen.getByText('Lapar')).toBeInTheDocument();
    expect(screen.getAllByText('Butuh perhatian / belum yakin').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Unggahan')).toBeInTheDocument();
    expect(screen.getByText('Rekaman')).toBeInTheDocument();
    expect(screen.getByText('6,0 dtk')).toBeInTheDocument();
    expect(screen.getByText('4,0 dtk')).toBeInTheDocument();

    // Melebar: deskripsi, faktor, bar
    await user.click(screen.getByRole('button', { name: /Lapar/ }));
    expect(screen.getByRole('button', { name: /Lapar/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Pola tangis berirama teratur/)).toBeInTheDocument();
    expect(screen.getByText('File: tangis.wav')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Faktor pendukung' })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { name: 'Kemiripan dengan tiap kategori' })).toHaveLength(1);

    // Hapus satu entri
    const deleteButtons = screen.getAllByRole('button', { name: 'Hapus entri' });
    expect(deleteButtons).toHaveLength(2);
    await user.click(deleteButtons[0] as HTMLElement);
    expect(loadHistory(window.localStorage).map((e) => e.id)).toEqual(['seed-1']);
    expect(screen.queryByText('Rekaman')).not.toBeInTheDocument();

    // Hapus semua: dialog konfirmasi inline, Batal mempertahankan entri
    await user.click(screen.getByRole('button', { name: 'Hapus semua' }));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText('Hapus semua riwayat? Tindakan ini tidak bisa dibatalkan.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(loadHistory(window.localStorage)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Hapus semua' }));
    const dialog2 = screen.getByRole('alertdialog');
    await user.click(within(dialog2).getByRole('button', { name: 'Hapus semua' }));
    expect(loadHistory(window.localStorage)).toEqual([]);
    expect(screen.getByText('Belum ada riwayat analisis.')).toBeInTheDocument();

    // CTA empty state mengembalikan ke tab Analisis
    await user.click(screen.getByRole('button', { name: 'Mulai analisis' }));
    expect(screen.getByRole('tab', { name: 'Analisis' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: /Mulai merekam/ })).toBeInTheDocument();
  });

  it('data riwayat korup diabaikan tanpa crash', async () => {
    window.localStorage.setItem(HISTORY_KEY, '{rusak');
    render(<App />);
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Riwayat' }));
    expect(screen.getByText('Belum ada riwayat analisis.')).toBeInTheDocument();
  });
});
