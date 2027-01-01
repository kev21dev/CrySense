import { describe, expect, it } from 'vitest';
import { decideFromFeatures } from '../../engine/analyze';
import { makeFeatures } from '../../engine/__tests__/signals';
import type { HistoryEntry } from '../../engine/types';
import {
  HISTORY_KEY,
  MAX_HISTORY,
  addHistoryEntry,
  clearHistory,
  deleteHistoryEntry,
  isValidHistoryEntry,
  loadHistory,
  saveHistory,
} from '../history';

/** Storage in-memory untuk tes (tanpa jsdom). */
class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();
  failSet = false;
  failGet = false;

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    if (this.failGet) throw new Error('SecurityError');
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.failSet) throw new Error('QuotaExceededError');
    this.map.set(key, value);
  }
}

function makeEntry(i: number, overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  const result = decideFromFeatures(makeFeatures());
  return {
    id: `entry-${i}`,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
    source: i % 2 === 0 ? 'record' : 'upload',
    ...(i % 2 === 1 ? { fileName: `bayi-${i}.wav` } : {}),
    durationSec: 3,
    result,
    ...overrides,
  };
}

describe('storage/history', () => {
  it('loadHistory pada storage kosong → []', () => {
    const storage = new MemoryStorage();
    expect(loadHistory(storage)).toEqual([]);
  });

  it('addHistoryEntry menaruh entri terbaru di indeks 0', () => {
    const storage = new MemoryStorage();
    const a = addHistoryEntry(makeEntry(1), storage);
    const b = addHistoryEntry(makeEntry(2), storage);
    expect(a.saved).toBe(true);
    expect(b.saved).toBe(true);
    expect(b.entries.map((e) => e.id)).toEqual(['entry-2', 'entry-1']);
    expect(loadHistory(storage).map((e) => e.id)).toEqual(['entry-2', 'entry-1']);
  });

  it('menambah 60 entri → panjang 50, terbaru dulu, 10 tertua terbuang', () => {
    const storage = new MemoryStorage();
    for (let i = 0; i < 60; i++) {
      const { entries } = addHistoryEntry(makeEntry(i), storage);
      expect(entries.length).toBe(Math.min(i + 1, MAX_HISTORY));
    }
    const loaded = loadHistory(storage);
    expect(loaded).toHaveLength(50);
    expect(loaded[0]?.id).toBe('entry-59');
    expect(loaded[49]?.id).toBe('entry-10');
    for (let i = 0; i < 10; i++) {
      expect(loaded.some((e) => e.id === `entry-${i}`)).toBe(false);
    }
  });

  it('deleteHistoryEntry menghapus satu entri dan menulis ke storage', () => {
    const storage = new MemoryStorage();
    for (let i = 0; i < 3; i++) addHistoryEntry(makeEntry(i), storage);
    const after = deleteHistoryEntry('entry-1', storage);
    expect(after.map((e) => e.id)).toEqual(['entry-2', 'entry-0']);
    expect(loadHistory(storage).map((e) => e.id)).toEqual(['entry-2', 'entry-0']);
    // id yang tidak ada tidak mengubah apa pun
    expect(deleteHistoryEntry('tidak-ada', storage).map((e) => e.id)).toEqual(['entry-2', 'entry-0']);
  });

  it('clearHistory mengosongkan daftar dan storage', () => {
    const storage = new MemoryStorage();
    addHistoryEntry(makeEntry(1), storage);
    addHistoryEntry(makeEntry(2), storage);
    const after = clearHistory(storage);
    expect(after).toEqual([]);
    expect(loadHistory(storage)).toEqual([]);
    const raw = storage.getItem(HISTORY_KEY);
    expect(raw === null || raw === '[]').toBe(true);
  });

  it('JSON rusak → [] tanpa crash', () => {
    const storage = new MemoryStorage();
    storage.setItem(HISTORY_KEY, '{bukan json');
    expect(loadHistory(storage)).toEqual([]);
  });

  it('JSON bukan array → []', () => {
    const storage = new MemoryStorage();
    storage.setItem(HISTORY_KEY, JSON.stringify({ entries: [makeEntry(1)] }));
    expect(loadHistory(storage)).toEqual([]);
    storage.setItem(HISTORY_KEY, '"teks"');
    expect(loadHistory(storage)).toEqual([]);
    storage.setItem(HISTORY_KEY, 'null');
    expect(loadHistory(storage)).toEqual([]);
  });

  it('item tidak lengkap/tidak valid dibuang, item valid dipertahankan', () => {
    const storage = new MemoryStorage();
    const valid = makeEntry(1);
    const invalidItems: unknown[] = [
      null,
      42,
      {},
      { ...makeEntry(2), id: '' },
      { ...makeEntry(3), createdAt: 'bukan-tanggal' },
      { ...makeEntry(4), source: 'mic' },
      { ...makeEntry(5), durationSec: 'tiga' },
      { ...makeEntry(6), result: null },
      { ...makeEntry(7), result: { ...makeEntry(7).result, category: 'lapar' } },
      { ...makeEntry(8), result: { ...makeEntry(8).result, confidenceBand: 'tinggi' } },
      { ...makeEntry(9), result: { ...makeEntry(9).result, scores: [] } },
      { ...makeEntry(10), result: { ...makeEntry(10).result, features: null } },
    ];
    storage.setItem(HISTORY_KEY, JSON.stringify([...invalidItems, valid]));
    const loaded = loadHistory(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.id).toBe('entry-1');
    expect(isValidHistoryEntry(valid)).toBe(true);
    for (const bad of invalidItems) expect(isValidHistoryEntry(bad)).toBe(false);
  });

  it('setItem melempar error → addHistoryEntry mengembalikan saved:false dan tetap mengembalikan daftar', () => {
    const storage = new MemoryStorage();
    addHistoryEntry(makeEntry(0), storage);
    storage.failSet = true;
    const { entries, saved } = addHistoryEntry(makeEntry(1), storage);
    expect(saved).toBe(false);
    expect(entries.map((e) => e.id)).toEqual(['entry-1', 'entry-0']);
    // daftar di memori tetap bisa dipakai meski tidak tersimpan
    storage.failSet = false;
    expect(loadHistory(storage).map((e) => e.id)).toEqual(['entry-0']);
  });

  it('storage melempar error saat dibaca → [] dan tidak crash', () => {
    const storage = new MemoryStorage();
    storage.failGet = true;
    expect(loadHistory(storage)).toEqual([]);
    storage.failSet = true;
    const { entries, saved } = addHistoryEntry(makeEntry(1), storage);
    expect(saved).toBe(false);
    expect(entries.map((e) => e.id)).toEqual(['entry-1']);
  });

  it('saveHistory menimpa isi dan memotong ke 50', () => {
    const storage = new MemoryStorage();
    const many = Array.from({ length: 70 }, (_, i) => makeEntry(i));
    expect(saveHistory(many, storage)).toBe(true);
    expect(loadHistory(storage)).toHaveLength(50);
    expect(loadHistory(storage)[0]?.id).toBe('entry-0');
  });

  it('serialisasi JSON hanya berisi field HistoryEntry, tanpa audio/base64/blob', () => {
    const storage = new MemoryStorage();
    addHistoryEntry(makeEntry(1), storage);
    const raw = storage.getItem(HISTORY_KEY) as string;
    expect(raw).toBeTruthy();
    expect(raw).not.toMatch(/base64|data:audio|blob/i);
    const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
    expect(parsed).toHaveLength(1);
    const item = parsed[0] as Record<string, unknown>;
    const allowedTop = ['id', 'createdAt', 'source', 'fileName', 'durationSec', 'result'];
    for (const key of Object.keys(item)) expect(allowedTop).toContain(key);
    const result = item.result as Record<string, unknown>;
    expect(Object.keys(result).sort()).toEqual(
      ['category', 'confidence', 'confidenceBand', 'features', 'scores', 'top2Margin'].sort(),
    );
  });
});
