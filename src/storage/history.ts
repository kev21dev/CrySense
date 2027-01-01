import type { HistoryEntry } from '../engine/types';

export const HISTORY_KEY = 'crysense.history.v1';
export const MAX_HISTORY = 50;

const CATEGORY_IDS = new Set(['hungry', 'tired', 'discomfort', 'pain', 'gas', 'attention']);

function defaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function resolveStorage(storage?: Storage): Storage | null {
  return storage ?? defaultStorage();
}

/** Validasi longgar bentuk HistoryEntry agar data korup tidak membuat app crash. */
export function isValidHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  if (typeof e.id !== 'string' || e.id.length === 0) return false;
  if (typeof e.createdAt !== 'string' || Number.isNaN(Date.parse(e.createdAt))) return false;
  if (e.source !== 'record' && e.source !== 'upload') return false;
  if (e.fileName !== undefined && typeof e.fileName !== 'string') return false;
  if (typeof e.durationSec !== 'number' || !Number.isFinite(e.durationSec)) return false;

  const r = e.result;
  if (typeof r !== 'object' || r === null) return false;
  const res = r as Record<string, unknown>;
  if (typeof res.category !== 'string' || !CATEGORY_IDS.has(res.category)) return false;
  if (typeof res.confidence !== 'number' || !Number.isFinite(res.confidence)) return false;
  if (res.confidenceBand !== 'high' && res.confidenceBand !== 'medium' && res.confidenceBand !== 'low') {
    return false;
  }
  if (!Array.isArray(res.scores) || res.scores.length !== 5) return false;
  if (typeof res.features !== 'object' || res.features === null) return false;
  return true;
}

/** Baca riwayat tervalidasi; JSON rusak / storage error → []. */
export function loadHistory(storage?: Storage): HistoryEntry[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryEntry).slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

function writeHistory(entries: HistoryEntry[], store: Storage | null): boolean {
  if (!store) return false;
  try {
    store.setItem(HISTORY_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

/** Timpa seluruh riwayat. */
export function saveHistory(entries: HistoryEntry[], storage?: Storage): boolean {
  return writeHistory(entries.slice(0, MAX_HISTORY), resolveStorage(storage));
}

/** Tambah entri di posisi teratas, potong ke 50. `saved:false` bila storage gagal ditulis. */
export function addHistoryEntry(
  entry: HistoryEntry,
  storage?: Storage,
): { entries: HistoryEntry[]; saved: boolean } {
  const store = resolveStorage(storage);
  const current = store ? loadHistory(store) : [];
  const entries = [entry, ...current].slice(0, MAX_HISTORY);
  const saved = writeHistory(entries, store);
  return { entries, saved };
}

/** Hapus satu entri berdasarkan id. */
export function deleteHistoryEntry(id: string, storage?: Storage): HistoryEntry[] {
  const store = resolveStorage(storage);
  const entries = loadHistory(store ?? undefined).filter((e) => e.id !== id);
  writeHistory(entries, store);
  return entries;
}

/** Hapus semua riwayat. */
export function clearHistory(storage?: Storage): HistoryEntry[] {
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.removeItem(HISTORY_KEY);
    } catch {
      // abaikan: storage tidak bisa diakses
    }
  }
  return [];
}
