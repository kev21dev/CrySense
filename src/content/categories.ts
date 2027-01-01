import type {
  AnalysisResult,
  CategoryId,
  ConfidenceBand,
  FallbackReason,
} from '../engine/types';

export interface CategoryMeta {
  label: string;
  emoji: string;
  color: string;
  description: string;
}

/** Enam hasil (spec §5.1). */
export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  hungry: {
    label: 'Lapar',
    emoji: '🍼',
    color: '#F59E0B',
    description: 'Pola tangis berirama teratur — sering dikaitkan dengan rasa lapar.',
  },
  tired: {
    label: 'Kantuk',
    emoji: '😴',
    color: '#6366F1',
    description: 'Tangis bernada rendah dan lebih lembut, kadang berhenti-berhenti seperti mengantuk.',
  },
  discomfort: {
    label: 'Tidak nyaman',
    emoji: '🧷',
    color: '#14B8A6',
    description: 'Tangis pendek-pendek yang tidak beraturan — bisa karena popok, pakaian, atau suhu.',
  },
  pain: {
    label: 'Sakit perut',
    emoji: '😣',
    color: '#E11D48',
    description:
      'Tangis nyaring bernada tinggi dan sulit berhenti — perhatikan bila berlangsung lama atau bayi tampak kesakitan.',
  },
  gas: {
    label: 'Perlu sendawa / gas',
    emoji: '💨',
    color: '#0EA5E9',
    description:
      'Tangis pendek bernada rendah dan terdengar tertahan — sering muncul setelah menyusu.',
  },
  attention: {
    label: 'Butuh perhatian / belum yakin',
    emoji: '❓',
    color: '#64748B',
    description:
      'Pola belum cukup kuat atau bukan tangisan. Deskripsi tergantung alasan fallback.',
  },
};

/** Urutan tampilan tetap untuk 5 kategori klasifikasi (bukan attention). */
export const CLASSIFIER_ORDER = ['hungry', 'tired', 'discomfort', 'pain', 'gas'] as const;

/** Copy deck UI (spec §8.5) — verbatim. */
export const COPY = {
  appName: 'CrySense',
  tagline: 'Estimasi arti tangisan bayi dari pola suara',
  tabAnalyze: 'Analisis',
  tabHistory: 'Riwayat',
  tabHow: 'Cara Kerja',
  modeRecord: 'Rekam',
  modeUpload: 'Unggah',
  recordStart: 'Mulai merekam',
  recordHint: 'Rekam hingga 10 detik. Dekatkan mikrofon ke bayi.',
  recordStop: 'Berhenti & analisis',
  recordCancel: 'Batalkan',
  recordRequesting: 'Menunggu izin mikrofon…',
  uploadChoose: 'Pilih file audio',
  uploadDrop: 'atau seret file ke sini',
  uploadHint: 'WAV, MP3, M4A, OGG · 1–15 detik · maks. 20 MB',
  analyzing: 'Menganalisis pola suara…',
  resultHeading: 'Hasil analisis',
  resultAgain: 'Analisis ulang',
  resultRetryHint: 'Coba rekam ulang lebih dekat ke bayi saat tangis terdengar jelas.',
  resultTruncatedNote: 'Hanya 10 detik pertama yang dianalisis.',
  resultFactors: 'Faktor pendukung',
  resultFactorsWeak: 'Faktor yang paling menonjol (belum cukup kuat)',
  resultBars: 'Kemiripan dengan tiap kategori',
  resultAnalyzedAudio: 'Audio yang dianalisis',
  fallbackTitle: 'Butuh perhatian / belum yakin',
  fallbackLowConfidence:
    'Pola tangisan belum cocok kuat dengan satu arti tertentu. Coba rekam ulang saat tangis terdengar lebih jelas.',
  fallbackNonCry:
    'Suara tangisan tidak terdeteksi dengan jelas. Pastikan bayi menangis dekat mikrofon, lalu coba lagi.',
  historyTitle: 'Riwayat analisis',
  historyEmpty: 'Belum ada riwayat analisis.',
  historyStart: 'Mulai analisis',
  historyClearAll: 'Hapus semua',
  historyDeleteEntry: 'Hapus entri',
  historyConfirm: 'Hapus semua riwayat? Tindakan ini tidak bisa dibatalkan.',
  historyConfirmYes: 'Hapus semua',
  historyConfirmNo: 'Batal',
  historySourceRecord: 'Rekaman',
  historySourceUpload: 'Unggahan',
  historyStorageFailed:
    'Riwayat tidak dapat disimpan di browser ini. Hasil analisis tetap bisa dilihat.',
  disclaimerShort: 'Estimasi berbasis pola akustik, bukan diagnosis medis.',
  disclaimerFull:
    'Hasil ini adalah estimasi berbasis pola akustik, bukan diagnosis medis. Jika bayi tampak sakit, sulit dihibur, atau Anda khawatir, segera konsultasikan dengan tenaga kesehatan.',
} as const;

export const BAND_LABEL: Record<ConfidenceBand, string> = {
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

/** `result.match`: "Kecocokan pola: Tinggi (58%)" */
export function matchLabel(band: ConfidenceBand, confidence: number): string {
  const pct = Math.round(confidence * 100);
  return `Kecocokan pola: ${BAND_LABEL[band]} (${pct}%)`;
}

export const FALLBACK_MESSAGE: Record<FallbackReason, string> = {
  non_cry: COPY.fallbackNonCry,
  low_confidence: COPY.fallbackLowConfidence,
};

/** Ringkasan tampilan sebuah AnalysisResult — dipakai ResultCard & detail Riwayat. */
export interface ResultPresentation {
  emoji: string;
  label: string;
  color: string;
  message: string;
  /** "Tinggi (58%)" / "Rendah (33%)"; null untuk non_cry (tidak ada kecocokan). */
  badge: string | null;
  factorsHeading: string | null;
  factors: string[];
  showBars: boolean;
  isFallback: boolean;
  fallbackReason: FallbackReason | null;
}

export function presentResult(result: AnalysisResult): ResultPresentation {
  const meta = CATEGORY_META[result.category];
  if (result.category !== 'attention') {
    const top = result.scores[0];
    return {
      emoji: meta.emoji,
      label: meta.label,
      color: meta.color,
      message: meta.description,
      badge: `${BAND_LABEL[result.confidenceBand]} (${Math.round(result.confidence * 100)}%)`,
      factorsHeading: COPY.resultFactors,
      factors: top ? top.factors : [],
      showBars: true,
      isFallback: false,
      fallbackReason: null,
    };
  }

  const reason: FallbackReason = result.fallbackReason ?? 'low_confidence';
  if (reason === 'non_cry') {
    return {
      emoji: meta.emoji,
      label: COPY.fallbackTitle,
      color: meta.color,
      message: COPY.fallbackNonCry,
      badge: null,
      factorsHeading: null,
      factors: [],
      showBars: false,
      isFallback: true,
      fallbackReason: reason,
    };
  }

  const top = result.scores[0];
  return {
    emoji: meta.emoji,
    label: COPY.fallbackTitle,
    color: meta.color,
    message: COPY.fallbackLowConfidence,
    badge: `Rendah (${Math.round(result.confidence * 100)}%)`,
    factorsHeading: COPY.resultFactorsWeak,
    factors: top ? top.factors : [],
    showBars: true,
    isFallback: true,
    fallbackReason: reason,
  };
}

/** Kode error UI (spec §13). */
export type ErrorCode =
  | 'mic_denied'
  | 'mic_unavailable'
  | 'record_unsupported'
  | 'too_short'
  | 'too_long'
  | 'file_too_large'
  | 'invalid_type'
  | 'decode'
  | 'unknown'
  | 'history_storage_failed';

/** Pesan error UI (spec §13) — verbatim. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  mic_denied: 'Izin mikrofon ditolak. Aktifkan izin mikrofon di browser lalu coba lagi.',
  mic_unavailable: 'Mikrofon tidak ditemukan atau tidak dapat diakses.',
  record_unsupported: 'Perekam suara tidak didukung di browser ini. Gunakan fitur unggah audio.',
  too_short: 'Audio terlalu pendek (minimal 1 detik).',
  too_long: 'Audio terlalu panjang (maksimal 15 detik).',
  file_too_large: 'Ukuran file maksimal 20 MB.',
  invalid_type: 'File yang dipilih bukan audio.',
  decode: 'File audio tidak bisa dibaca. Coba file WAV, MP3, M4A, atau OGG.',
  unknown: 'Terjadi kesalahan. Coba lagi.',
  history_storage_failed:
    'Riwayat tidak dapat disimpan di browser ini. Hasil analisis tetap bisa dilihat.',
};

export const AUDIO_LIMITS = {
  MIN_DURATION_SEC: 1.0,
  MAX_UPLOAD_DURATION_SEC: 15.0,
  MAX_RECORD_DURATION_SEC: 10.0,
  MAX_FILE_BYTES: 20 * 1024 * 1024,
  ALLOWED_EXTENSIONS: ['wav', 'mp3', 'm4a', 'mp4', 'aac', 'ogg', 'oga', 'webm', 'flac'],
} as const;

/** Validasi tipe file: MIME audio/* ATAU ekstensi yang diizinkan (spec §13). */
export function isAllowedAudioFile(file: { type: string; name: string }): boolean {
  if (file.type.toLowerCase().startsWith('audio/')) return true;
  const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : '';
  return (AUDIO_LIMITS.ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}
