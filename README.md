# CrySense — Estimasi Arti Tangisan Bayi

Aplikasi web responsif berbahasa Indonesia yang mengestimasi arti tangisan bayi dari pola suara menjadi 5 kemungkinan (**Lapar**, **Kantuk**, **Tidak nyaman**, **Sakit perut**, **Perlu sendawa / gas**) ditambah fallback **Butuh perhatian / belum yakin**.

> **Disclaimer:** CrySense adalah estimasi berbasis pola akustik, **bukan diagnosis medis**. Jika bayi tampak sakit, sulit dihibur, atau Anda khawatir, segera konsultasikan dengan tenaga kesehatan.

- 100% berjalan di browser: tanpa backend, tanpa model ML, tanpa panggilan jaringan saat runtime, tanpa cookie/analytics/pihak ketiga.
- Audio tidak pernah diunggah dan tidak disimpan. Riwayat hanya menyimpan ringkasan hasil (JSON) di `localStorage` browser.
- Spesifikasi lengkap ada di [`spec.md`](./spec.md).

## Menjalankan

Prasyarat: Node.js 20+ dan npm (dikembangkan dengan Node 26.15.1 / npm 11.21.3).

> **Catatan Windows (PowerShell):** PowerShell sering memblokir `npm.ps1`. Gunakan **`npm.cmd`** (mis. `npm.cmd install`) atau `cmd /c npm ...`.

```powershell
npm.cmd install        # pasang dependensi
npm.cmd run dev        # server pengembangan (buka http://localhost:5173)
npm.cmd test           # jalankan seluruh unit + tes komponen (Vitest)
npm.cmd run test:watch # mode watch
npm.cmd run build      # cek TypeScript strict + build produksi ke dist/
npm.cmd run preview    # pratinjau hasil build
```

Mikrofon browser hanya tersedia di `localhost` atau HTTPS. Di browser tanpa `MediaRecorder`/`getUserMedia`, panel rekam dinonaktifkan dan fitur unggah tetap bisa dipakai.

## Cara Pakai

1. **Analisis → Rekam**: klik **Mulai merekam**, izinkan mikrofon, rekam 1–10 detik (berhenti otomatis di 10 dtk). Hasil muncul otomatis.
2. **Analisis → Unggah**: pilih file audio WAV/MP3/M4A/OGG (atau seret ke area unggah). Ukuran maks. 20 MB, durasi 1–15 dtk; hanya 10 dtk pertama yang dianalisis.
3. **Riwayat**: 50 hasil terakhir tersimpan di browser ini (tanpa audio). Klik entri untuk detail; hapus satu per satu atau **Hapus semua**.
4. **Cara Kerja**: penjelasan pipeline, fitur akustik, keterbatasan, privasi, dan disclaimer.

## Ringkasan Cara Kerja

1. **Decode & pra-proses** (`src/audio/decode.ts`): `decodeAudioData` → downmix mono → resample ke 16 kHz → ambil 10 detik pertama (`Float32Array`).
2. **Ekstraksi fitur** (`src/engine/features.ts`): frame 40 ms dengan hop 20 ms; RMS per frame, ambang aktivitas adaptif `max(-50, peakRmsDb − 28)`; estimasi f0 per frame dengan autokorelasi ternormalisasi; harmonisitas; pusat spektrum (FFT 1024 + Hann); segmentasi burst (gabung jeda < 120 ms, buang burst < 120 ms); statistik jeda, rasio aktivitas/voiced, dll.
3. **Gate tangisan** (`isCryLike`): `activeDurationSec ≥ 0,5`, `activeRatio ≥ 0,15`, `voicedFrameRatio ≥ 0,25`, `f0Median` 200–900 Hz. Gagal gate → fallback `attention/non_cry`.
4. **Aturan skor** (`src/engine/rules.ts`): 5 kategori × 5 indikator berbobot (total bobot 1,00 per kategori) memakai helper `up`, `down`, `band`; skor dinormalisasi menjadi `share` (Σ = 1) yang ditampilkan sebagai **"Kecocokan pola"** — bukan probabilitas kebenaran.
5. **Keputusan** (`src/engine/analyze.ts`):
   - tidak lolos gate → `attention` (`non_cry`, kecocokan 0);
   - `top.score < 0,55` ATAU `top.share < 0,30` ATAU `top.score − second.score < 0,10` → `attention` (`low_confidence`);
   - selain itu kategori teratas; band kepercayaan: `high` ≥ 0,45, `medium` ≥ 0,35, sisanya `low`.
6. **Hasil** disimpan otomatis ke riwayat (maks. 50, terbaru di atas) dan dapat diputar ulang selama sesi (object URL; audio tidak pernah masuk storage).

## Arsitektur Singkat

```
src/
├─ main.tsx / App.tsx          shell, state view/result/status/error/riwayat, object URL audio
├─ styles/global.css           design token (spec §8.2) + seluruh style, mobile-first
├─ content/categories.ts       CATEGORY_META, copy deck UI, pesan error, helper tampilan hasil
├─ engine/                     murni TypeScript tanpa DOM, deterministik
│  ├─ types.ts                 semua tipe data (AcousticFeatures, AnalysisResult, HistoryEntry, ...)
│  ├─ dsp.ts                   FFT radix-2, RMS dB, autokorelasi/f0, pusat spektrum, helper statistik
│  ├─ features.ts              extractFeatures(pcm): AcousticFeatures + gate isCryLike
│  ├─ rules.ts                 RULES, up/down/band, scoreCategories()
│  ├─ analyze.ts               decideFromFeatures(), analyzePcm(pcm, sampleRate)
│  └─ __tests__/               dsp, features, rules, analyze (termasuk 6 vektor prototipe spec §9.8)
├─ audio/
│  ├─ decode.ts                decodeToMono16k(blob) → { pcm, durationSec }
│  └─ useRecorder.ts           hook MediaRecorder + getUserMedia + timer + level + auto-stop 10 dtk
├─ storage/
│  ├─ history.ts               load/save/add/delete/clear + validasi (key: crysense.history.v1)
│  └─ __tests__/history.test.ts
└─ components/                 TabBar, AnalyzeView, RecorderPanel, UploadPanel, LevelMeter,
                               ResultCard, ProbabilityBars, Disclaimer, HistoryView, HowItWorksView
```

Dependensi runtime hanya `react` dan `react-dom`; sisanya devDependencies (Vite, TypeScript, Vitest, Testing Library).

## Mengubah Aturan di `rules.ts`

Semua ambang dan bobot aturan terkumpul di `RULES` (`src/engine/rules.ts`); komponen UI tidak perlu disentuh.

- Setiap kategori punya **tepat 5 indikator**; tiap indikator berisi `id`, `weight`, `evaluate(features)` (0..1), dan `factor(features)` (teks faktor pendukung bahasa Indonesia).
- **Total `weight` per kategori wajib 1,00** (diuji di `rules.test.ts`).
- Contoh mengubah indikator: pada kategori `'pain'`, ubah `evaluate: (f) => num(f.f0MedianHz, (v) => up(v, 450, 600))` menjadi ambang lain, mis. `up(v, 480, 620)`.
- Teks faktor yang muncul hanya untuk indikator dengan nilai ≥ 0,5 (maks. 3 faktor, diurutkan menurut `weight × nilai`).
- Helper: `up(x, a, b)` naik linear 0→1; `down(x, a, b)` = `1 − up`; `band(x, lo, hi, padLo, padHi)` = puncak datar di `[lo, hi]`.
- Ambang keputusan/fallback/band ada di `src/engine/analyze.ts` (`FALLBACK_TOP_SCORE_MIN`, `FALLBACK_SHARE_MIN`, `FALLBACK_MARGIN_MIN`, `BAND_HIGH_MIN`, `BAND_MEDIUM_MIN`); ambang gate ada di `src/engine/features.ts`.
- Setelah mengubah aturan, sesuaikan angka harapan di `src/engine/__tests__/rules.test.ts` / `analyze.test.ts` (vektor prototipe spec §9.8) lalu jalankan `npm.cmd test`. Aplikasi hanya menampilkan apa pun yang dihasilkan `rules.ts`/`analyze.ts`.

## Riwayat & Privasi

- Key `localStorage`: `crysense.history.v1`; nilai: array JSON `HistoryEntry` (terbaru di indeks 0, maks. 50).
- Data korup/tidak valid dibuang saat dibaca; kegagalan storage tidak menghalangi hasil analisis (muncul pesan non-blocking).
- Tidak ada field audio/base64/blob di riwayat. Audio hanya hidup di memori sebagai object URL untuk pemutar ulang, lalu di-revoke saat diganti/di-reset/unmount.
- Semua pemrosesan audio, ekstraksi fitur, dan skoring terjadi di perangkat pengguna.

## Pengujian

- `npm.cmd test` — unit test engine (DSP, fitur, aturan, orkestrator), storage riwayat, serta tes komponen `ResultCard` dan `App`.
- `npm.cmd run build` — `tsc --noEmit` (strict, tanpa `any`) lalu build Vite.
- Checklist QA manual ada di `spec.md` §12.3.

## Batasan

- Heuristik dari ciri akustik umum tangisan bayi; **belum diuji secara klinis** dan tidak mengklaim akurasi.
- Hasil dipengaruhi jarak mikrofon, kebisingan, dan kualitas rekaman; satu rekaman diasumsikan satu bayi.
- "Butuh perhatian / belum yakin" adalah fallback (bukan tangisan / bukti lemah), bukan kategori klasifikasi langsung.
- Bahasa Indonesia saja, tema terang saja; tanpa akun, tanpa sinkronisasi, tanpa PWA/offline.

## Disclaimer

Hasil CrySense adalah **estimasi berbasis pola akustik, bukan diagnosis medis**. Jika bayi tampak sakit, sulit dihibur, atau Anda khawatir, segera konsultasikan dengan tenaga kesehatan.
