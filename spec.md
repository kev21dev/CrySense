# SPEC — CrySense: Aplikasi Pendeteksi Arti Tangisan Bayi (Rule-Based, 100% di Browser)

| | |
|---|---|
| Versi spec | 1.0 |
| Tanggal | 2027-01-01 |
| Status | Siap dieksekusi |
| Lokasi proyek | `D:\Project Opencode\Test2` |
| Bahasa UI | Bahasa Indonesia |
| Sifat dokumen | Sumber kebenaran tunggal untuk implementasi. Jika ada keraguan, ikuti dokumen ini. |

> **Penting — kejujuran metodologi.** Aplikasi ini memakai **heuristik rule-based** (bukan model machine learning). Hasilnya adalah **estimasi**, bukan diagnosis medis, dan tidak ada klaim akurasi klinis. Semua teks UI, disclaimer, dan dokumentasi wajib mencerminkan hal ini.

---

## 1. Ringkasan

**CrySense** adalah web app responsif yang membantu orang tua/penjaga mengestimasi kemungkinan arti tangisan bayi dari rekaman suara. Pengguna merekam langsung (maks. 10 detik) atau mengunggah file audio (1–15 detik), lalu aplikasi menampilkan:

- satu dari **6 kemungkinan hasil** (5 arti + 1 fallback "Butuh perhatian / belum yakin"),
- tingkat kecocokan pola (Tinggi/Sedang/Rendah + persentase),
- faktor akustik pendukung,
- rincian kekuatan bukti untuk tiap kategori,
- dan menyimpan **riwayat analisis** di browser.

Seluruh pemrosesan audio (decode, resample, ekstraksi fitur, scoring) berjalan **di dalam browser** memakai Web Audio API + TypeScript murni. **Tidak ada backend, tidak ada model ML, tidak ada API berbayar, tidak ada panggilan jaringan saat runtime.**

---

## 2. Keputusan yang Sudah Dikonfirmasi Pengguna

| Area | Keputusan | Konsekuensi untuk implementasi |
|---|---|---|
| Platform | Web app responsif (mobile-first) | Jalan di browser HP & desktop; mikrofon via `getUserMedia`; butuh `localhost`/HTTPS |
| Metode analisis | **Rule-based, 100% di browser** | Tanpa backend, tanpa unduhan model, tanpa API; engine DSP + aturan skor di klien |
| Kategori hasil | 5 arti + fallback = 6 hasil | Lapar, Kantuk, Tidak nyaman, Sakit perut, Perlu sendawa/gas, Butuh perhatian/belum yakin |
| Input | Rekam + unggah file | MediaRecorder (maks. 10 dtk) dan file audio 1–15 dtk |
| Fitur | Riwayat analisis | Disimpan lokal di browser; tanpa login |
| Tidak dipilih (jangan dibuat) | Tips menenangkan, UI dua bahasa, akun/login, mode offline | Di luar scope |
| Biaya | Gratis, tanpa API berbayar | Tidak ada dependensi berbayar atau panggilan jaringan runtime |
| Dataset/model | Tidak ada | Tidak perlu dataset; aturan berbasis ciri akustik umum |
| Stack | Dipilih di spec ini | Vite + React + TypeScript + Vitest |

---

## 3. Tujuan & Non-Tujuan

### 3.1 Tujuan
1. Pengguna dapat merekam atau mengunggah tangisan bayi dengan cepat di HP maupun desktop.
2. Aplikasi menampilkan estimasi arti tangisan beserta tingkat kecocokan, faktor pendukung, dan rincian skor secara transparan.
3. Semua audio diproses lokal di browser; tidak ada audio yang dikirim atau disimpan.
4. Riwayat analisis tersimpan di browser dan bisa dikelola (lihat detail, hapus satu, hapus semua).
5. Aplikasi jujur soal keterbatasan: jelas bahwa ini estimasi rule-based, bukan diagnosis.

### 3.2 Non-Tujuan (Out of Scope)
- Diagnosis medis, saran pengobatan, atau klaim akurasi klinis.
- Backend, database server, akun, sinkronisasi antar perangkat.
- Model ML / AI / API eksternal (lihat Lampiran A untuk rencana masa depan).
- Pemantauan bayi terus-menerus, deteksi live/streaming, notifikasi.
- Tips menenangkan bayi per kategori; UI bahasa Inggris; mode offline/PWA service worker; dark mode.
- Deployment ke hosting tertentu (build statis `dist/` cukup; panduan deploy dasar di README).
- Analisis audio > 15 detik atau rekaman > 10 detik.
- Lebih dari satu bayi/suara latar kompleks dalam satu rekaman.

---

## 4. Ruang Lingkup

**Termasuk:** scaffold proyek, engine DSP + rules + unit test, UI 3 tab (Analisis, Riwayat, Cara Kerja), perekam mikrofon, unggah file, decode/resample di browser, tampilan hasil, riwayat lokal, disclaimer, halaman Cara Kerja, README, error handling, responsive + aksesibilitas dasar.

**Tidak termasuk:** semua poin di §3.2.

---

## 5. Istilah & Definisi Kategori

### 5.1 Enam Hasil

| id | Emoji | Label UI | Warna | Deskripsi (tampil di hasil) |
|---|---|---|---|---|
| `hungry` | 🍼 | **Lapar** | `#F59E0B` | Pola tangis berirama teratur — sering dikaitkan dengan rasa lapar. |
| `tired` | 😴 | **Kantuk** | `#6366F1` | Tangis bernada rendah dan lebih lembut, kadang berhenti-berhenti seperti mengantuk. |
| `discomfort` | 🧷 | **Tidak nyaman** | `#14B8A6` | Tangis pendek-pendek yang tidak beraturan — bisa karena popok, pakaian, atau suhu. |
| `pain` | 😣 | **Sakit perut** | `#E11D48` | Tangis nyaring bernada tinggi dan sulit berhenti — perhatikan bila berlangsung lama atau bayi tampak kesakitan. |
| `gas` | 💨 | **Perlu sendawa / gas** | `#0EA5E9` | Tangis pendek bernada rendah dan terdengar tertahan — sering muncul setelah menyusu. |
| `attention` | ❓ | **Butuh perhatian / belum yakin** | `#64748B` | Fallback: pola belum cukup kuat atau bukan tangisan. Deskripsi tergantung `fallbackReason`. |

Kategori `attention` **bukan** hasil klasifikasi langsung; ia adalah fallback dengan dua alasan:

| `fallbackReason` | Kapan | Pesan UI |
|---|---|---|
| `non_cry` | Audio tidak lolos gate tangisan (hening, terlalu pelan, tidak ada nada vokal, dsb.) | "Suara tangisan tidak terdeteksi dengan jelas. Pastikan bayi menangis dekat mikrofon, lalu coba lagi." |
| `low_confidence` | Tangisan terdeteksi, tetapi bukti untuk kategori mana pun lemah/ambigu | "Pola tangisan belum cocok kuat dengan satu arti tertentu. Coba rekam ulang saat tangis terdengar lebih jelas." |

### 5.2 Istilah Teknis
- **f0 (nada dasar):** frekuensi fundamental suara (Hz), diestimasi per frame dengan autokorelasi.
- **Frame:** potongan sinyal 40 ms dengan hop 20 ms.
- **Ledakan (burst):** satu segmen suara aktif yang dipisahkan jeda dari ledakan lain.
- **Gate tangisan:** syarat minimal agar audio dianggap mengandung tangisan (`isCryLike`).
- **Skor (S):** kekuatan bukti mentah 0–1 untuk satu kategori.
- **Share / kecocokan pola (P):** porsi skor kategori terhadap total skor 5 kategori (0–1).

---

## 6. User Flow

### 6.1 Skenario A — Rekam lalu analisis
1. Pengguna membuka tab **Analisis** (default). Mode **Rekam** aktif.
2. Klik **Mulai merekam** → browser meminta izin mikrofon (jika belum).
3. Selama merekam: timer `0.0 / 10.0 dtk`, level meter bergerak, tombol **Berhenti & analisis** + **Batalkan**.
4. Rekaman berhenti otomatis di 10 detik, atau saat pengguna menekan Berhenti.
5. Jika durasi < 1 detik → error `too_short`, audio dibuang. Jika ≥ 1 detik → status "Menganalisis pola suara…".
6. Hasil muncul di ResultCard (lihat §8.4), otomatis tersimpan ke riwayat.
7. Pengguna bisa memutar ulang audio, menekan **Analisis ulang**, atau pindah ke tab Riwayat.

### 6.2 Skenario B — Unggah file lalu analisis
1. Pengguna memilih mode **Unggah**, lalu memilih file audio (atau seret & lepas — opsional).
2. Validasi: ukuran ≤ 20 MB, bisa didecode, durasi 1–15 detik. Gagal → pesan error sesuai §13, tetap di state idle.
3. Durasi > 10 detik → hanya 10 detik pertama yang dianalisis; `durationSec` asli tetap dicatat.
4. Status "Menganalisis pola suara…" → ResultCard → tersimpan ke riwayat.

### 6.3 Skenario C — Riwayat
1. Tab **Riwayat** menampilkan entri terbaru di atas (maks. 50).
2. Klik entri → detail melebar (faktor, bar bukti, deskripsi). Tidak ada pemutar audio di riwayat (audio tidak disimpan).
3. Hapus satu entri (ikon tempat sampah) atau **Hapus semua** (dengan konfirmasi).
4. Riwayat kosong → empty state + tombol **Mulai analisis** yang membuka tab Analisis.

### 6.4 Skenario D — Cara Kerja
Tab **Cara Kerja** menjelaskan pipeline, fitur akustik, keterbatasan, privasi, dan disclaimer.

### 6.5 Skenario E — Error
Semua error tampil sebagai banner/teks error di dekat input (bukan `alert()`), `role="alert"`, dan bisa hilang saat pengguna mencoba lagi.

---

## 7. Kebutuhan Fungsional

### 7.1 Shell & Navigasi
- **FR-01** Aplikasi punya 3 tab: **Analisis**, **Riwayat**, **Cara Kerja** (default: Analisis). Tab bar ada di bawah header, bisa diakses keyboard (`role="tablist"`, `aria-selected`).
- **FR-02** Seluruh teks UI berbahasa Indonesia; `<html lang="id">`. Tidak ada request jaringan saat runtime (font sistem, tanpa CDN, tanpa analytics).
- **FR-03** Disclaimer singkat tampil di footer setiap tab: *"Estimasi berbasis pola akustik, bukan diagnosis medis."* Disclaimer lengkap (§8.6) tampil di ResultCard, halaman Cara Kerja, dan sebelum menyimpan apa pun.
- **FR-04** State hasil analisis terakhir disimpan di state `App` sehingga tetap ada saat berpindah tab dan kembali. Jika pengguna meninggalkan tab Analisis saat sedang merekam, rekaman dibatalkan dan mikrofon dilepas.

### 7.2 Input Rekaman
- **FR-05** Tombol **Mulai merekam** meminta mikrofon via `navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })`.
- **FR-06** Selama merekam tampil: timer `0.0 / 10.0 dtk` (update tiap 100 ms), level meter (RMS via `AnalyserNode`, `aria-hidden`), tombol **Berhenti & analisis** dan **Batalkan**.
- **FR-07** Rekaman berhenti otomatis tepat di 10,0 detik. Durasi < 1,0 detik → error `too_short`, blob dibuang. Durasi ≥ 1 detik → otomatis memicu analisis.
- **FR-08** **Batalkan** menghentikan MediaRecorder, melepas semua track mikrofon, membuang blob, kembali ke idle tanpa analisis.
- **FR-09** Pemilihan `mimeType` MediaRecorder: coba berurutan `audio/webm;codecs=opus`, `audio/webm`, `audio/mp4`, `audio/ogg;codecs=opus`, lalu default browser. Jika `MediaRecorder` atau `getUserMedia` tidak tersedia → panel rekam dinonaktifkan dengan pesan `record_unsupported`; unggah tetap bisa.
- **FR-10** Semua track mikrofon dan `AudioContext` level meter wajib dihentikan/ditutup saat stop, batal, error, atau unmount.

### 7.3 Input Unggah
- **FR-11** Tombol **Pilih file audio** (`<input type="file" accept="audio/*">`). Seret & lepas file ke dropzone bersifat opsional (boleh dilewati).
- **FR-12** Validasi berurutan: ukuran file ≤ 20 MB → decode → durasi 1–15 detik. Lihat tabel error §13.
- **FR-13** Durasi 10–15 detik: hanya 10 detik pertama yang dianalisis. `durationSec` pada riwayat = durasi asli file. Untuk file > 10 dtk, tampilkan catatan kecil di ResultCard: *"Hanya 10 detik pertama yang dianalisis."*
- **FR-14** Setelah file diproses (sukses atau gagal), nilai input file di-reset agar file yang sama bisa dipilih lagi. `fileName` disimpan untuk entri riwayat (source `upload`).

### 7.4 Pra-Pemrosesan Audio
- **FR-15** Decode memakai `AudioContext.decodeAudioData` (dipanggil dari user gesture). Jika gagal → error `decode`.
- **FR-16** Downmix ke mono (rata-rata kanal), resample ke 16.000 Hz memakai `OfflineAudioContext(1, ceil(min(duration,10) * 16000), 16000)`, hasil berupa `Float32Array`.
- **FR-17** `durationSec` asli dihitung dari `AudioBuffer.duration` sebelum truncation.

### 7.5 Analisis
- **FR-18** Analisis dijalankan otomatis setelah input valid; tidak ada tombol "Analisis" terpisah. Saat berjalan tampil status *"Menganalisis pola suara…"* dan input/aksi diblokir dari klik ganda.
- **FR-19** Engine analisis adalah fungsi murni deterministik sesuai §9 (`analyzePcm(pcm: Float32Array): AnalysisResult`). Input PCM yang sama → hasil identik.
- **FR-20** Jika `localStorage` tidak tersedia/penuh, analisis tetap tampil; tampilkan pesan non-blocking `history_storage_failed`.

### 7.6 Tampilan Hasil (ResultCard)
- **FR-21** Hasil normal menampilkan: emoji + label kategori, badge kecocokan (`Tinggi`/`Sedang`/`Rendah`) + persentase, deskripsi kategori, pemutar audio (replay), daftar **Faktor pendukung** (maks. 3), grafik bar **Kemiripan dengan tiap kategori** untuk 5 kategori (persentase, urut dari terbesar), tombol **Analisis ulang**, dan disclaimer lengkap.
- **FR-22** Hasil fallback `low_confidence`: judul **Butuh perhatian / belum yakin**, pesan alasan `low_confidence`, bar 5 kategori tetap tampil, dan faktor dari kategori dengan skor tertinggi ditampilkan dengan judul *"Faktor yang paling menonjol (belum cukup kuat)"*. Tidak ada badge Tinggi/Sedang; tampilkan badge `Rendah`.
- **FR-23** Hasil fallback `non_cry`: judul **Butuh perhatian / belum yakin**, pesan alasan `non_cry`, **tanpa** bar dan tanpa faktor. Tampilkan saran singkat: *"Coba rekam ulang lebih dekat ke bayi saat tangis terdengar jelas."*
- **FR-24** **Analisis ulang** mengosongkan hasil & URL audio, kembali ke input idle, fokus ke panel input.
- **FR-25** Hasil disimpan otomatis ke riwayat tepat satu kali per analisis (bukan saat render ulang).

### 7.7 Riwayat
- **FR-26** Riwayat disimpan di `localStorage` key `crysense.history.v1`; format & batas di §10.4. Menyimpan maksimal 50 entri; entri ke-51 dibuang (yang tertua).
- **FR-27** Tab Riwayat menampilkan daftar terbaru di atas: tanggal & waktu (`Intl.DateTimeFormat('id-ID')`), emoji + label hasil, badge `Tinggi/Sedang/Rendah` + %, badge sumber (`Rekaman`/`Unggahan`), durasi. Klik entri → detail melebar: deskripsi kategori, faktor, bar 5 kategori. Tidak ada pemutar audio di riwayat.
- **FR-28** Hapus satu entri (tombol berlabel aria `Hapus entri`) dan **Hapus semua** (konfirmasi inline: *"Hapus semua riwayat? Tindakan ini tidak bisa dibatalkan."* dengan tombol **Hapus semua** / **Batal**).
- **FR-29** Empty state: *"Belum ada riwayat analisis."* + tombol **Mulai analisis** (membuka tab Analisis).
- **FR-30** Data riwayat korup/tidak valid diabaikan (dianggap kosong) tanpa crash; error storage ditangani sesuai §13.

### 7.8 Cara Kerja & Disclaimer
- **FR-31** Halaman **Cara Kerja** menampilkan konten §8.6 (pipeline, fitur akustik, keterbatasan, privasi, disclaimer). Tidak ada istilah pemasaran yang mengklaim akurasi medis.

### 7.9 Privasi
- **FR-32** Audio tidak pernah dikirim ke jaringan dan tidak disimpan ke storage. Riwayat hanya berisi JSON ringkasan hasil (tanpa base64/blob audio). Tidak ada cookie, analytics, atau pihak ketiga.

### 7.10 Aksesibilitas
- **FR-33** Semua tombol/input punya nama aksesibel; target sentuh ≥ 44×44 px; fokus terlihat; kontras teks ≥ 4.5:1; hasil diumumkan via `aria-live="polite"`; error via `role="alert"`; hormati `prefers-reduced-motion`.

---

## 8. Desain UI/UX

### 8.1 Prinsip Visual
- Mobile-first, hangat & menenangkan (tema bayi): latar krem lembut, kartu putih, sudut membulat besar, bayangan halus, aksen biru lembut.
- Satu kolom, `max-width: 560px` di mobile; di desktop (≥ 900px) konten tetap satu kolom `max-width: 720px` di tengah agar fokus.
- Bahasa visual jujur: persentase selalu diberi label **"Kecocokan pola"** (bukan "akurasi" atau "probabilitas benar").

### 8.2 Design Token (CSS Variables)
```css
--color-bg: #FFF8F3;
--color-surface: #FFFFFF;
--color-text: #1F2937;
--color-muted: #64748B;
--color-border: #F1E7DF;
--color-primary: #5B6CFF;
--color-primary-soft: #EEF0FF;
--radius-card: 20px;
--radius-control: 12px;
--shadow-card: 0 8px 24px rgba(31, 41, 55, 0.08);
--space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px;
```
Font: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. Tanpa font eksternal.

### 8.3 Tata Letak per Tab
**Header (semua tab):** nama aplikasi **CrySense** + tagline *"Estimasi arti tangisan bayi dari pola suara"* + tab bar (Analisis | Riwayat | Cara Kerja).

**Tab Analisis**
```
[ Mode: ( Rekam | Unggah ) ]
┌─ Panel input ──────────────────────────────┐
│  Rekam:  ( 🎙 Mulai merekam )              │
│          saat merekam: 3.2 / 10.0 dtk      │
│          [▓▓▓▓▓░░░░] level meter           │
│          [ Berhenti & analisis ] [Batalkan]│
│  Unggah: [ Pilih file audio ]              │
│          WAV, MP3, M4A, OGG · 1–15 dtk     │
│          · maks. 20 MB                     │
└────────────────────────────────────────────┘
┌─ ResultCard (setelah analisis) ────────────┐
│ 🍼  Lapar                     [Sedang 44%] │
│ Pola tangis berirama teratur — ...         │
│ ▶ ━━━━━━━━━━━━━━━━━━━━━━ 0:06              │
│ Faktor pendukung                           │
│  • Nada dasar sedang (≈400 Hz)             │
│  • Irama ledakan teratur                   │
│ Kemiripan dengan tiap kategori             │
│  Lapar            ████████████ 44%         │
│  Kantuk           ███████ 24%              │
│  ...                                       │
│ [ Analisis ulang ]                         │
│ ⚠ Disclaimer lengkap                       │
└────────────────────────────────────────────┘
Footer: Estimasi berbasis pola akustik, bukan diagnosis medis.
```

**Tab Riwayat:** judul + tombol **Hapus semua** (jika ada entri) → daftar kartu entri (ringkas; klik untuk detail) → empty state bila kosong.

**Tab Cara Kerja:** kartu-kartu bagian: Cara kerja, Fitur yang dihitung, Keterbatasan, Privasi, Disclaimer.

### 8.4 State UI
- `idle` → panel input.
- `requesting_permission` → tombol rekam menampilkan "Menunggu izin mikrofon…" (disabled).
- `recording` → timer, level meter, dua tombol; mode toggle & tab lain dinonaktifkan/dibatalkan sesuai FR-04.
- `analyzing` → spinner + teks "Menganalisis pola suara…"; input dinonaktifkan.
- `result` → ResultCard tampil; input kembali tersedia di atas.
- `error` → banner error `role="alert"` di dekat input; state tetap idle/result sebelumnya tidak rusak.

### 8.5 Copy Deck (wajib dipakai; boleh dirapikan tanpa mengubah makna)

| Kunci | Teks |
|---|---|
| `app.name` | CrySense |
| `app.tagline` | Estimasi arti tangisan bayi dari pola suara |
| `tab.analyze` | Analisis |
| `tab.history` | Riwayat |
| `tab.how` | Cara Kerja |
| `mode.record` | Rekam |
| `mode.upload` | Unggah |
| `record.start` | Mulai merekam |
| `record.hint` | Rekam hingga 10 detik. Dekatkan mikrofon ke bayi. |
| `record.stop` | Berhenti & analisis |
| `record.cancel` | Batalkan |
| `record.requesting` | Menunggu izin mikrofon… |
| `upload.choose` | Pilih file audio |
| `upload.drop` | atau seret file ke sini |
| `upload.hint` | WAV, MP3, M4A, OGG · 1–15 detik · maks. 20 MB |
| `analyzing` | Menganalisis pola suara… |
| `result.heading` | Hasil analisis |
| `result.match` | Kecocokan pola: {Tinggi\|Sedang\|Rendah} ({n}%) |
| `result.factors` | Faktor pendukung |
| `result.factorsWeak` | Faktor yang paling menonjol (belum cukup kuat) |
| `result.bars` | Kemiripan dengan tiap kategori |
| `result.analyzedAudio` | Audio yang dianalisis |
| `result.truncatedNote` | Hanya 10 detik pertama yang dianalisis. |
| `result.again` | Analisis ulang |
| `result.retryHint` | Coba rekam ulang lebih dekat ke bayi saat tangis terdengar jelas. |
| `fallback.title` | Butuh perhatian / belum yakin |
| `fallback.lowConfidence` | Pola tangisan belum cocok kuat dengan satu arti tertentu. Coba rekam ulang saat tangis terdengar lebih jelas. |
| `fallback.nonCry` | Suara tangisan tidak terdeteksi dengan jelas. Pastikan bayi menangis dekat mikrofon, lalu coba lagi. |
| `history.title` | Riwayat analisis |
| `history.empty` | Belum ada riwayat analisis. |
| `history.start` | Mulai analisis |
| `history.clearAll` | Hapus semua |
| `history.deleteEntry` | Hapus entri |
| `history.confirm` | Hapus semua riwayat? Tindakan ini tidak bisa dibatalkan. |
| `history.confirmYes` | Hapus semua |
| `history.confirmNo` | Batal |
| `history.sourceRecord` | Rekaman |
| `history.sourceUpload` | Unggahan |
| `history.storageFailed` | Riwayat tidak dapat disimpan di browser ini. Hasil analisis tetap bisa dilihat. |
| `disclaimer.short` | Estimasi berbasis pola akustik, bukan diagnosis medis. |
| `disclaimer.full` | Hasil ini adalah estimasi berbasis pola akustik, bukan diagnosis medis. Jika bayi tampak sakit, sulit dihibur, atau Anda khawatir, segera konsultasikan dengan tenaga kesehatan. |

### 8.6 Konten Halaman "Cara Kerja" (tampilkan; boleh dipecah menjadi kartu)

**Cara kerja**
1. Audio diproses sepenuhnya di browser Anda — tidak ada yang dikirim ke server.
2. Sinyal diubah ke mono 16 kHz, lalu dipecah menjadi frame 40 ms untuk menghitung fitur akustik: nada dasar (f0), variasi nada, harmonisitas, pusat spektrum, kekuatan suara, serta pola ledakan dan jeda tangis.
3. Fitur dicocokkan dengan aturan skor untuk 5 kategori: lapar, kantuk, tidak nyaman, sakit perut, dan perlu sendawa/gas.
4. Jika bukti terlalu lemah atau audio bukan tangisan, hasilnya "Butuh perhatian / belum yakin".
5. Aturan disusun dari ciri akustik umum tangisan bayi dan belum diuji secara klinis. Anggap sebagai petunjuk, bukan diagnosis.

**Fitur yang dihitung**
- Nada dasar (f0, Hz) dan variasinya (semitone)
- Harmonisitas (seberapa "murni/berdengung" suara)
- Pusat spektrum (Hz) — menggambarkan terang/rendahnya warna suara
- Variasi kekuatan suara (dB)
- Jumlah, kecepatan, durasi, dan keteraturan ledakan tangis, serta proporsi jeda

**Keterbatasan**
- Bukan alat medis; tidak ada akurasi klinis yang diklaim.
- Hasil dipengaruhi jarak mikrofon, kebisingan, dan kualitas rekaman.
- Satu rekaman diasumsikan berisi satu bayi; suara lain dapat mengganggu.
- "Butuh perhatian / belum yakin" adalah fallback, bukan hasil klasifikasi langsung.

**Privasi**
- Audio tidak pernah diunggah dan tidak disimpan.
- Riwayat hanya menyimpan ringkasan hasil (kategori, skor, fitur) di `localStorage` browser ini.
- Tidak ada analytics atau pihak ketiga.

---

## 9. Spesifikasi Mesin Analisis (Rule-Based)

Semua kode engine ada di `src/engine/` dan **murni TypeScript tanpa DOM** (bisa dites di Node/Vitest). Tidak boleh ada `any`; strict mode aktif.

### 9.1 Pipeline
```
File/Blob audio
  └─ decodeToMono16k()  [src/audio/decode.ts, memakai Web Audio API]
       → { pcm: Float32Array (16 kHz mono, ≤ 10 dtk), durationSec }
  └─ analyzePcm(pcm)    [src/engine/analyze.ts]
       ├─ extractFeatures(pcm)      → AcousticFeatures   (9.3)
       ├─ isCryLike(features)       → boolean            (9.4)
       ├─ scoreCategories(features) → ClassScore[5]      (9.5–9.6)
       └─ decide(...)               → AnalysisResult
```

### 9.2 Konstanta DSP

| Konstanta | Nilai | Catatan |
|---|---|---|
| `SR` | 16000 | sample rate analisis (Hz) |
| `FRAME_LEN` | 640 | 40 ms |
| `HOP_LEN` | 320 | 20 ms |
| `FFT_SIZE` | 1024 | frame di-zero-pad; resolusi 15,625 Hz/bin |
| `MIN_DURATION_SEC` | 1.0 | validasi input |
| `MAX_UPLOAD_DURATION_SEC` | 15.0 | validasi input |
| `MAX_RECORDING_SEC` | 10.0 | batas rekaman |
| `MAX_ANALYSIS_SEC` | 10.0 | hanya 10 dtk pertama dianalisis |
| `MAX_FILE_BYTES` | 20 × 1024 × 1024 | validasi upload |
| `RMS_FLOOR_DB` | −120 | batas bawah dBFS |
| `F0_LAG_MIN` | 16 | ≈ 1000 Hz |
| `F0_LAG_MAX` | 107 | ≈ 150 Hz |
| `VOICED_CORR_MIN` | 0.45 | ambang periodisitas frame voiced |
| `OCTAVE_PEAK_RATIO` | 0.85 | pilih lag terkecil dengan r ≥ 0.85 × rPeak |
| `GATE_F0_MIN` / `GATE_F0_MAX` | 200 / 900 | rentang f0 median agar dianggap tangisan |
| `BURST_BRIDGE_SEC` | 0.120 | jeda < 120 ms dianggap menyatu |
| `BURST_MIN_SEC` | 0.120 | ledakan lebih pendek dibuang |
| `CENTROID_MIN_HZ` / `CENTROID_MAX_HZ` | 100 / 5000 | rentang hitung pusat spektrum |

Jika `pcm.length < FRAME_LEN` → langsung kembalikan fitur kosong (`isCryLike: false`). Jumlah frame `T = floor((N − FRAME_LEN) / HOP_LEN) + 1`.

### 9.3 Ekstraksi Fitur (`features.ts`)

**Per frame `t` (indeks sampel awal `t·HOP_LEN`):**
1. `rmsDb[t] = max(RMS_FLOOR_DB, 20·log10(sqrt(mean(x²)) + 1e-12))` pada 640 sampel frame.
2. `peakRmsDb = max(rmsDb)`.
3. `activityThresholdDb = max(−50, peakRmsDb − 28)`. Frame **aktif** jika `rmsDb[t] ≥ activityThresholdDb`.
4. **Autokorelasi** untuk f0: pada frame mentah yang sudah dikurangi rata-ratanya (tanpa window), untuk lag `k = 16..107`:
   `r(k) = Σ_{n=0}^{N−1−k} x[n]·x[n+k] / sqrt( Σ x[n]² · Σ x[n+k]² )` (jika penyebut 0 → r = 0).
   - `rPeak = max r(k)`.
   - Kandidat = lag lokal maksimum (`r(k) > r(k−1)` dan `r(k) ≥ r(k+1)`) dengan `r(k) ≥ max(VOICED_CORR_MIN, OCTAVE_PEAK_RATIO·rPeak)`; pilih **lag terkecil**.
   - Refine dengan interpolasi parabolik: `δ = 0.5·(r(k−1) − r(k+1)) / (r(k−1) − 2·r(k) + r(k+1))` (0 jika penyebut 0); `lagF = k + δ`; `f0 = SR / lagF`; `harm = r(k)`.
   - Frame **voiced** jika frame aktif DAN `rPeak ≥ VOICED_CORR_MIN`; `f0` di-clamp ke [150, 1000].
5. **Spektrum**: frame × window Hann, zero-pad ke 1024, FFT radix-2; `P[i] = |X[i]|²`, `f_i = i·SR/FFT_SIZE`.
   - `centroid = Σ f_i·P[i] / Σ P[i]` untuk `f_i ∈ [100, 5000]` Hz (0 jika jumlah 0). Simpan centroid per frame aktif, lalu ambil **median**.

**Agregasi (definisi output `AcousticFeatures`):**

| Field | Tipe | Definisi |
|---|---|---|
| `analyzedDurationSec` | number | `pcm.length / SR` |
| `peakRmsDb` | number | maks `rmsDb` semua frame |
| `activityThresholdDb` | number | sesuai rumus di atas |
| `activeRatio` | number | jumlah frame aktif / total frame |
| `voicedFrameRatio` | number | frame voiced / frame aktif (0 jika tidak ada frame aktif) |
| `meanRmsDb` | number | rata-rata `rmsDb` frame aktif (−100 jika tidak ada) |
| `rmsStdDb` | number | std populasi `rmsDb` frame aktif (0 jika < 2 frame) |
| `f0MedianHz` | number \| null | median f0 frame voiced (null jika 0 voiced) |
| `f0StdSemitones` | number \| null | std populasi dari `s_i = 12·log2(f0_i / 440)` frame voiced (null jika 0 voiced; 0 jika 1 voiced) |
| `harmonicityMean` | number \| null | rata-rata `harm` frame voiced (null jika 0 voiced) |
| `spectralCentroidHz` | number \| null | median centroid frame aktif (null jika tidak ada) |
| `burstCount` | number | jumlah burst hasil segmentasi di bawah |
| `activeDurationSec` | number | total durasi burst (setelah merge) |
| `activeSpanSec` | number | dari awal burst pertama sampai akhir burst terakhir |
| `burstRatePerSec` | number | `burstCount / activeSpanSec` (0 jika span 0) |
| `meanBurstDurSec` | number | rata-rata durasi burst (0 jika tidak ada) |
| `burstDurCv` | number | `stdPopulasi(durasi burst) / meanBurstDurSec` (0 jika < 2 burst) |
| `pauseRatio` | number | total jeda antar-burst / `activeSpanSec` (0 jika < 2 burst atau span 0) |
| `isCryLike` | boolean | hasil gate §9.4 |

**Segmentasi burst** (dari array boolean frame aktif):
- Gabungkan run aktif yang dipisahkan jeda `< 0.120 dtk` (yaitu ≤ 5 frame non-aktif di antara dua frame aktif).
- Durasi burst = `(lastActiveIdx − firstActiveIdx)·HOP_LEN/SR + FRAME_LEN/SR`.
- Buang burst dengan durasi `< 0.120 dtk`.
- Jeda antar-burst = `(firstActiveIdx_{i+1} − lastActiveIdx_i)·HOP_LEN/SR` (≥ 0).
- `activeDurationSec = Σ durasi burst`; `activeSpanSec = akhir burst terakhir − awal burst pertama`; `pauseRatio = Σ jeda / activeSpanSec`.

### 9.4 Gate `isCryLike`

```ts
isCryLike =
  activeDurationSec >= 0.5 &&
  activeRatio >= 0.15 &&
  voicedFrameRatio >= 0.25 &&
  f0MedianHz !== null &&
  f0MedianHz >= 200 && f0MedianHz <= 900;
```
Catatan: `activeRatio` dihitung dari frame aktif mentah (sebelum merge). Jika `isCryLike === false`, hasil pasti fallback `non_cry` (skor tetap dihitung untuk arsip, tetapi UI tidak menampilkan bar/faktor).

### 9.5 Aturan Skor per Kategori (`rules.ts`)

**Helper** (semua ter-clamp ke [0,1]):
```ts
up(x, a, b)      = clamp((x − a) / (b − a), 0, 1)            // 0 di x ≤ a, 1 di x ≥ b
down(x, a, b)    = 1 − up(x, a, b)                            // 1 di x ≤ a, 0 di x ≥ b
band(x, lo, hi, padLo, padHi) = min(up(x, lo − padLo, lo), down(x, hi, hi + padHi))
```
Jika fitur yang dipakai bernilai `null`, nilai indikator = 0.

**Tabel aturan default** (setiap kategori punya 5 indikator; bobot tiap kategori berjumlah 1.00):

**`pain` — Sakit perut**

| Indikator | Bobot | Fungsi |
|---|---|---|
| f0 tinggi | 0.30 | `up(f0, 450, 600)` |
| variasi nada tinggi | 0.25 | `up(fv, 2.0, 4.0)` |
| harmonisitas rendah | 0.15 | `down(harm, 0.50, 0.75)` |
| energi naik-turun | 0.15 | `up(rv, 3.0, 7.0)` |
| ledakan panjang | 0.15 | `up(bd, 1.0, 1.8)` |

**`hungry` — Lapar**

| Indikator | Bobot | Fungsi |
|---|---|---|
| f0 sedang | 0.25 | `band(f0, 320, 460, 80, 100)` |
| nada stabil | 0.20 | `down(fv, 1.0, 2.5)` |
| ledakan teratur | 0.20 | `down(cv, 0.25, 0.60)` |
| laju ledakan | 0.20 | `band(br, 1.0, 2.5, 0.5, 1.0)` |
| durasi ledakan | 0.15 | `band(bd, 0.25, 0.90, 0.15, 0.60)` |

**`tired` — Kantuk**

| Indikator | Bobot | Fungsi |
|---|---|---|
| f0 rendah | 0.30 | `down(f0, 330, 430)` |
| nada stabil | 0.15 | `down(fv, 1.5, 3.0)` |
| centroid rendah | 0.20 | `down(cen, 900, 1500)` |
| energi merata | 0.15 | `down(rv, 2.5, 5.0)` |
| jeda panjang | 0.20 | `up(pr, 0.25, 0.50)` |

**`discomfort` — Tidak nyaman**

| Indikator | Bobot | Fungsi |
|---|---|---|
| f0 sedang | 0.20 | `band(f0, 380, 540, 80, 100)` |
| variasi nada | 0.20 | `up(fv, 1.5, 3.5)` |
| ledakan tidak teratur | 0.25 | `up(cv, 0.40, 0.80)` |
| durasi ledakan | 0.15 | `band(bd, 0.20, 0.80, 0.15, 0.50)` |
| ledakan sering | 0.20 | `band(br, 1.2, 3.0, 0.5, 1.0)` |

**`gas` — Perlu sendawa / gas**

| Indikator | Bobot | Fungsi |
|---|---|---|
| f0 rendah | 0.25 | `down(f0, 320, 420)` |
| harmonisitas rendah | 0.25 | `down(harm, 0.45, 0.70)` |
| centroid rendah | 0.20 | `down(cen, 800, 1300)` |
| ledakan singkat | 0.15 | `down(bd, 0.35, 0.70)` |
| ledakan tidak teratur | 0.15 | `up(cv, 0.30, 0.70)` |

Singkatan: `f0 = f0MedianHz`, `fv = f0StdSemitones`, `harm = harmonicityMean`, `cen = spectralCentroidHz`, `rv = rmsStdDb`, `br = burstRatePerSec`, `bd = meanBurstDurSec`, `cv = burstDurCv`, `pr = pauseRatio`.

**Format aturan di kode:** array konfigurasi yang bisa diubah di satu tempat:
```ts
interface RuleIndicator { id: string; weight: number; evaluate: (f: AcousticFeatures) => number; factor: (f: AcousticFeatures) => string; }
interface CategoryRule { category: ClassifierCategoryId; indicators: RuleIndicator[]; }
export const RULES: CategoryRule[]; // 5 kategori, urutan tetap: hungry, tired, discomfort, pain, gas
```

**Template faktor** (dipakai untuk `factor(f)`; angka diformat: f0 bulat, fv/bd/br 1 desimal, pr persen bulat). Faktor hanya ditampilkan jika nilai indikator ≥ 0.5, diurutkan berdasarkan `weight × nilai` menurun, maksimal 3 per kategori.

| Kategori | id indikator → teks faktor |
|---|---|
| pain | f0 → `Nada dasar tinggi (≈{f0} Hz)` · fv → `Nada sangat bervariasi ({fv} semitone)` · harm → `Suara terdengar kasar/tidak murni` · rv → `Kekuatan suara naik-turun tajam` · bd → `Ledakan tangis panjang (≈{bd} detik)` |
| hungry | f0 → `Nada dasar sedang (≈{f0} Hz)` · fv → `Nada relatif stabil ({fv} semitone)` · cv → `Irama ledakan teratur` · br → `Ledakan berulang cepat ({br}/detik)` · bd → `Ledakan singkat–sedang (≈{bd} detik)` |
| tired | f0 → `Nada dasar rendah (≈{f0} Hz)` · fv → `Nada relatif stabil ({fv} semitone)` · cen → `Warna suara rendah/lembut` · rv → `Kekuatan suara merata` · pr → `Banyak jeda panjang ({pr}%)` |
| discomfort | f0 → `Nada dasar sedang (≈{f0} Hz)` · fv → `Nada berubah-ubah ({fv} semitone)` · cv → `Irama ledakan tidak teratur` · bd → `Lama ledakan bervariasi (≈{bd} detik)` · br → `Ledakan sering muncul ({br}/detik)` |
| gas | f0 → `Nada dasar rendah (≈{f0} Hz)` · harm → `Suara terdengar tertahan/kasar` · cen → `Warna suara rendah` · bd → `Ledakan sangat singkat (≈{bd} detik)` · cv → `Irama ledakan tidak teratur` |

### 9.6 Skor, Normalisasi, dan Keputusan

```ts
score_c = Σ_i weight_i · evaluate_i(f)                 // 0..1
sumScore = Σ_c score_c
share_c  = sumScore > 0 ? score_c / sumScore : 0       // 0..1, total share = 1
```
Urutkan `scores` menurun berdasarkan `score` (seri → urutan tetap `hungry, tired, discomfort, pain, gas`). `top2Margin = scores[0].score − scores[1].score`.

**Keputusan (berurutan):**
1. Jika `isCryLike === false` → `{ category: 'attention', fallbackReason: 'non_cry', confidence: 0, confidenceBand: 'low' }`.
2. `top = scores[0]`. Jika `top.score < 0.55` ATAU `top.share < 0.30` ATAU `top2Margin < 0.10` → `{ category: 'attention', fallbackReason: 'low_confidence', confidence: top.share, confidenceBand: 'low' }`.
3. Selain itu → `{ category: top.category, confidence: top.share, confidenceBand }` dengan band:
   - `high` jika `share ≥ 0.45`
   - `medium` jika `0.35 ≤ share < 0.45`
   - `low` jika `share < 0.35`

`ClassScore = { category, score, share, factors: string[] }`. `AnalysisResult` (lihat §10.3) menyimpan `scores` (5 item, terurut), `top2Margin`, `features`.

### 9.7 Pseudocode `analyzePcm`

```ts
export function analyzePcm(pcm: Float32Array, sampleRate = 16000): AnalysisResult {
  // sampleRate harus 16000; pemanggil bertanggung jawab (assert/throw jika beda)
  const features = extractFeatures(pcm);
  const scores = scoreCategories(features);            // 5 ClassScore terurut menurun
  const top = scores[0], second = scores[1];
  const top2Margin = top.score - second.score;

  if (!features.isCryLike) {
    return { category: 'attention', fallbackReason: 'non_cry', confidence: 0,
             confidenceBand: 'low', scores, top2Margin, features };
  }
  if (top.score < 0.55 || top.share < 0.30 || top2Margin < 0.10) {
    return { category: 'attention', fallbackReason: 'low_confidence',
             confidence: top.share, confidenceBand: 'low', scores, top2Margin, features };
  }
  const confidenceBand = top.share >= 0.45 ? 'high' : top.share >= 0.35 ? 'medium' : 'low';
  return { category: top.category, confidence: top.share, confidenceBand, scores, top2Margin, features };
}
```

### 9.8 Vektor Uji Prototipe (wajib lolos di `rules.test.ts`)

Nilai `score_c` dan `share_c` dihitung dari tabel §9.5 (toleransi ±0.005). Semua fitur yang tidak disebut di vektor diisi netral (lihat kolom lengkap).

| Vektor | f0 | fv | harm | cen | rv | br | bd | cv | pr | Hasil diharapkan |
|---|---|---|---|---|---|---|---|---|---|---|
| pain | 640 | 4.2 | 0.50 | 1800 | 7.0 | 0.80 | 1.90 | 0.40 | 0.10 | `pain`, S_top 1.000, share 0.584, band `high` |
| hungry | 400 | 0.8 | 0.75 | 1100 | 2.0 | 1.60 | 0.50 | 0.22 | 0.15 | `hungry`, S_top 1.000, share 0.437, band `medium` |
| tired | 290 | 1.2 | 0.70 | 800 | 2.0 | 0.70 | 0.90 | 0.40 | 0.45 | `tired`, S_top 0.960, share 0.423, band `medium` |
| discomfort | 470 | 3.2 | 0.60 | 1200 | 4.0 | 2.00 | 0.50 | 0.70 | 0.30 | `discomfort`, S_top 0.907, share 0.382, band `medium` |
| gas | 290 | 1.5 | 0.35 | 650 | 3.0 | 2.20 | 0.20 | 0.65 | 0.25 | `gas`, S_top 0.980, share 0.327, band `low` |
| ambigu | 500 | 2.2 | 0.60 | 1400 | 4.0 | 1.00 | 1.20 | 0.50 | 0.20 | `attention` / `low_confidence` (S_top 0.520 < 0.55) |

Vektor prototipe ini adalah fitur sintetis untuk menguji konsistensi aturan — **bukan** bukti akurasi terhadap tangisan nyata.

### 9.9 Kalibrasi & Batasan
- Ambang dan bobot di §9.5 adalah **default awal** yang diturunkan dari ciri akustik umum (nada, variabilitas, ritme, kasar/tidaknya suara). Ini bukan hasil pelatihan data dan belum divalidasi klinis.
- Semua angka aturan wajib berada di `rules.ts` sebagai konstanta bernama (bukan magic number tersebar) agar mudah dikalibrasi ulang.
- Jangan menambah klaim akurasi dalam teks/dokumentasi. Jika ada kalibrasi dari data nyata di kemudian hari, catat metodenya di README (di luar scope spec ini).

---

## 10. Arsitektur Teknis & Struktur Proyek

### 10.1 Stack & Perintah
- **Bahasa:** TypeScript (strict, tanpa `any`).
- **Frontend:** React + Vite (versi stabil terbaru saat implementasi).
- **Styling:** CSS murni dengan design token (§8.2) — tanpa framework CSS.
- **Routing:** tidak perlu library; 3 tab dikelola state di `App.tsx`.
- **Testing:** Vitest (+ jsdom/testing-library hanya bila menulis tes komponen).
- **Runtime dependencies:** hanya `react`, `react-dom`. Tidak ada dependensi berat/eksternal lain.
- **Lingkungan:** Node 26.15.1, npm 11.21.3 (Windows). Catatan: PowerShell memblokir `npm.ps1`; gunakan **`npm.cmd`** atau `cmd /c npm ...` bila perlu.
- **Scripts `package.json`:** `dev` (vite), `build` (`tsc -b && vite build`), `preview` (vite preview), `test` (`vitest run`), `test:watch` (`vitest`).
- Mikrofon browser hanya tersedia di `localhost` atau HTTPS.

### 10.2 Struktur Folder (target akhir)

```
D:\Project Opencode\Test2\
├─ spec.md                      (dokumen ini)
├─ README.md
├─ package.json
├─ package-lock.json
├─ tsconfig.json
├─ vite.config.ts
├─ index.html
├─ .gitignore
└─ src\
   ├─ main.tsx                  entry React
   ├─ App.tsx                   shell, state view/result/history/error
   ├─ vite-env.d.ts
   ├─ styles\global.css         token + seluruh style
   ├─ content\categories.ts     CATEGORY_META (label, emoji, warna, deskripsi) + teks §8.5
   ├─ engine\
   │  ├─ types.ts               semua tipe (lihat §10.3)
   │  ├─ dsp.ts                 FFT radix-2, rmsDb, autokorelasi/f0, helper matematika
   │  ├─ features.ts            extractFeatures(pcm): AcousticFeatures
   │  ├─ rules.ts               RULES, helper up/down/band, scoreCategories, factors
   │  ├─ analyze.ts             analyzePcm + decide (orchestrator, tanpa DOM)
   │  └─ __tests__\             dsp.test.ts, features.test.ts, rules.test.ts, analyze.test.ts
   ├─ audio\
   │  ├─ decode.ts              decodeToMono16k(blob) → { pcm, durationSec }
   │  └─ useRecorder.ts         hook MediaRecorder + getUserMedia + timer + level
   ├─ storage\
   │  ├─ history.ts             load/save/add/delete/clear + validasi
   │  └─ __tests__\history.test.ts
   └─ components\
      ├─ TabBar.tsx
      ├─ AnalyzeView.tsx        mode toggle + panel input + ResultCard + error banner
      ├─ RecorderPanel.tsx
      ├─ UploadPanel.tsx
      ├─ LevelMeter.tsx
      ├─ ResultCard.tsx
      ├─ ProbabilityBars.tsx
      ├─ HistoryView.tsx
      ├─ HowItWorksView.tsx
      └─ Disclaimer.tsx
```

### 10.3 Tipe Data (`src/engine/types.ts`)

```ts
export type ClassifierCategoryId = 'hungry' | 'tired' | 'discomfort' | 'pain' | 'gas';
export type CategoryId = ClassifierCategoryId | 'attention';
export type FallbackReason = 'non_cry' | 'low_confidence';
export type ConfidenceBand = 'high' | 'medium' | 'low';
export type AudioSource = 'record' | 'upload';

export interface AcousticFeatures {
  analyzedDurationSec: number;
  peakRmsDb: number;
  activityThresholdDb: number;
  activeRatio: number;
  voicedFrameRatio: number;
  meanRmsDb: number;
  rmsStdDb: number;
  f0MedianHz: number | null;
  f0StdSemitones: number | null;
  harmonicityMean: number | null;
  spectralCentroidHz: number | null;
  burstCount: number;
  activeDurationSec: number;
  activeSpanSec: number;
  burstRatePerSec: number;
  meanBurstDurSec: number;
  burstDurCv: number;
  pauseRatio: number;
  isCryLike: boolean;
}

export interface ClassScore {
  category: ClassifierCategoryId;
  score: number;    // 0..1
  share: number;    // 0..1, Σ share = 1 (atau 0 semua bila total skor 0)
  factors: string[]; // maks. 3, bahasa Indonesia
}

export interface AnalysisResult {
  category: CategoryId;
  fallbackReason?: FallbackReason;   // hanya ada jika category === 'attention'
  confidence: number;                // share kategori teratas; 0 untuk non_cry
  confidenceBand: ConfidenceBand;
  scores: ClassScore[];              // 5 item, terurut menurun
  top2Margin: number;
  features: AcousticFeatures;
}

export interface HistoryEntry {
  id: string;               // crypto.randomUUID()
  createdAt: string;        // ISO 8601
  source: AudioSource;
  fileName?: string;        // hanya upload
  durationSec: number;      // durasi asli input (1–15 dtk; rekaman ≤ 10 dtk)
  result: AnalysisResult;
}
```

### 10.4 Riwayat & `localStorage`

- Key: **`crysense.history.v1`**; nilai: JSON array `HistoryEntry[]` (terbaru di indeks 0). Maksimal **50** entri.
- API (`storage/history.ts`, parameter `storage: Storage = window.localStorage` agar mudah dites):
  - `loadHistory(storage?)` → array tervalidasi; JSON rusak/bukan array → `[]`; item tidak valid dibuang; `storage` melempar error → `[]`.
  - `addHistoryEntry(entry, storage?)` → `{ entries, saved: boolean }`; prepend, potong ke 50, tulis; jika `setItem` gagal → `saved:false` dan kembalikan daftar di memori.
  - `deleteHistoryEntry(id, storage?)` → daftar baru setelah dihapus (tetap ditulis ke storage).
  - `clearHistory(storage?)` → `[]` (hapus key; tulis `[]` atau `removeItem`, keduanya sah).
- Validasi item saat load: `id` string, `createdAt` dapat di-parse `Date`, `source` ∈ {record, upload}, `result.category` ∈ 6 id, `result.scores` array 5, `result.features` objek. Item gagal validasi dibuang.
- **Tidak boleh** ada audio/blob/base64 di entri riwayat.
- Entri baru dibuat di App setelah `analyzePcm` selesai: `{ id: crypto.randomUUID(), createdAt: new Date().toISOString(), source, fileName, durationSec, result }`, lalu `addHistoryEntry`. `saved === false` → tampilkan `history.storageFailed`.

### 10.5 Tanggung Jawab Modul
- `engine/dsp.ts`: murni matematis (FFT, window Hann, rmsDb, autokorelasi, clamp). Tanpa akses DOM dan tanpa state global.
- `engine/features.ts`: `extractFeatures(pcm: Float32Array): AcousticFeatures` — implementasi persis §9.3–§9.4, termasuk konstanta DSP.
- `engine/rules.ts`: `RULES`, helper `up/down/band`, `scoreCategories(features): ClassScore[]` — persis §9.5–§9.6.
- `engine/analyze.ts`: `analyzePcm(pcm, sampleRate = 16000)` — persis §9.7; lempar error jika `sampleRate !== 16000`.
- `audio/decode.ts`: `decodeToMono16k(blob: Blob): Promise<{ pcm: Float32Array; durationSec: number }>`; validasi durasi dilakukan pemanggil (atau disediakan helper `validateAudioDuration`). Error dipetakan ke kode di §13 oleh pemanggil.
- `audio/useRecorder.ts`: state mesin rekam (`idle | requesting | recording`), `start()`, `stop()`, `cancel()`, `elapsedSec`, `level` (0..1), `errorCode`; memilih mimeType sesuai FR-09; auto-stop 10 dtk; cleanup menyeluruh.
- `content/categories.ts`: `CATEGORY_META: Record<CategoryId, { label, emoji, color, description }>` + seluruh string UI (copy deck §8.5) agar tidak tersebar.
- `App.tsx`: state `view`, `history`, `result`, `status`, `error`; handler `onAnalyzed(pcm, meta)` → `analyzePcm` → buat `HistoryEntry` → simpan riwayat → set result + object URL audio; `history` event listener (`window.addEventListener('storage', ...)`) opsional.
- Komponen presentasional; jangan menaruh rumus DSP di komponen.

---

## 11. Kriteria Penerimaan (Acceptance Criteria)

| ID | Kriteria | Cara verifikasi |
|---|---|---|
| AC-01 | `npm install` lalu `npm run dev` sukses; aplikasi tampil tanpa error di console; 3 tab (Analisis, Riwayat, Cara Kerja) berfungsi | Jalankan manual di browser |
| AC-02 | `npm run build` sukses (TypeScript strict tanpa error); `npm test` semua lulus | Jalankan perintah |
| AC-03 | Alur rekam: izin mikrofon diminta, timer & level meter berjalan, auto-stop di 10,0 dtk, rekaman < 1 dtk ditolak dengan pesan `too_short` | Uji manual di Chrome/Edge dengan mikrofon |
| AC-04 | Alur unggah: file WAV/MP3/M4A/OGG valid dianalisis; file > 20 MB, non-audio, < 1 dtk, > 15 dtk ditolak dengan pesan masing-masing (§13); file 12 dtk dianalisis 10 dtk pertama + catatan `result.truncatedNote` | Uji manual dengan file contoh |
| AC-05 | ResultCard normal menampilkan emoji, label, badge band + %, deskripsi, pemutar audio, faktor (maks. 3), bar 5 kategori, tombol Analisis ulang, dan disclaimer | Uji manual + tes komponen |
| AC-06 | Hening total / bukan tangisan → hasil `attention` dengan `fallbackReason: 'non_cry'` tanpa bar & faktor; bukti lemah → `low_confidence` dengan pesan sesuai | Unit test + uji manual (rekam hening) |
| AC-07 | Riwayat: entri baru di paling atas, bertahan setelah reload, maks. 50, hapus satu, hapus semua dengan konfirmasi, empty state + CTA | Uji manual + unit test history |
| AC-08 | Tidak ada request jaringan setelah halaman dimuat; `localStorage` tidak memuat audio/base64/blob | Cek tab Network + inspect localStorage |
| AC-09 | Determinisme: `analyzePcm` dengan PCM identik menghasilkan objek identik | Unit test `analyze.test.ts` |
| AC-10 | Responsif 360 px s.d. 1280 px tanpa horizontal scroll; tombol nyaman disentuh (≥ 44 px) | DevTools responsive |
| AC-11 | Aksesibilitas: tab & tombol bisa dioperasikan keyboard, fokus terlihat, hasil diumumkan via `aria-live`, error `role="alert"`, kontras teks ≥ 4.5:1 | Uji keyboard + audit manual |
| AC-12 | Izin mikrofon ditolak → pesan `mic_denied`; browser tanpa MediaRecorder → pesan `record_unsupported`, panel unggah tetap berfungsi | Simulasikan/tolak izin |
| AC-13 | Tab Cara Kerja memuat seluruh konten §8.6 | Uji manual |
| AC-14 | README memuat cara install/run/test/build, catatan `npm.cmd` untuk Windows, ringkasan cara kerja, disclaimer, dan cara mengubah aturan di `rules.ts` | Baca README |
| AC-15 | Mengubah ambang/bobot aturan hanya perlu edit `rules.ts` (+ menyesuaikan tes prototipe) tanpa mengubah komponen UI | Inspeksi kode |

---

## 12. Rencana Pengujian

### 12.1 Unit Test Wajib (Vitest, `npm test`)

**`dsp.test.ts`**
- FFT: sinyal sinus 1000 Hz (16 kHz, 1024 sampel) → puncak magnitudo di bin ≈ 64.
- `rmsDb`: sinus amplitudo 1.0 → ≈ −3.01 dBFS; nol → `RMS_FLOOR_DB`.
- Autokorelasi/f0: sinus 400 Hz 2 dtk → `f0MedianHz` ≈ 400 ± 5 Hz, `harmonicityMean` > 0.9.
- White noise (deterministik LCG) → mayoritas frame tidak voiced (`voicedFrameRatio` rendah).

**`features.test.ts`** (sinyal sintetis dibangkitkan di test; SR 16 kHz)
- Hening 2 dtk → `activeRatio === 0`, `f0MedianHz === null`, `isCryLike === false`.
- Sinus 400 Hz 2 dtk dengan AM 2 Hz → `f0MedianHz` 400 ± 10, `isCryLike === true`, `activeRatio` > 0.9, `voicedFrameRatio` > 0.7, `harmonicityMean` > 0.8.
- 4 burst sinus 400 Hz masing-masing 0,5 dtk dengan jeda 0,25 dtk → `burstCount === 4`, `meanBurstDurSec` ≈ 0,52 ± 0,08, `burstDurCv` < 0.15, `pauseRatio` ≈ 0,27 ± 0,06, `burstRatePerSec` ≈ 1,45 ± 0,2.
- Sinus 650 Hz + vibrato ±8% pada 3 Hz selama 2 dtk → `f0MedianHz` ≈ 650 ± 20, `f0StdSemitones` > 0.5.
- PCM < 640 sampel → fitur kosong, `isCryLike === false`.

**`rules.test.ts`**
- Setiap kategori punya tepat 5 indikator dan total bobot = 1.00 (±1e-9).
- 6 vektor prototipe §9.8 → kategori, `score`, `share`, `confidenceBand` sesuai tabel (toleransi ±0.005; band: pain `high`, hungry `medium`, tired `medium`, discomfort `medium`, gas `low`, ambigu `attention/low_confidence`).
- `scores` selalu 5 item, terurut menurun, `Σ share === 1` (atau semua 0 bila total skor 0).
- `factors` tiap kategori prototipe: 1–3 item, tidak kosong, berbahasa Indonesia.
- `top2Margin` sesuai perhitungan.

**`analyze.test.ts`**
- `analyzePcm(new Float32Array(32000))` (hening 2 dtk) → `category 'attention'`, `fallbackReason 'non_cry'`, `confidence 0`, `confidenceBand 'low'`.
- Pola 4 burst 400 Hz (seperti di atas) → `features.isCryLike === true`, `category === 'hungry'`, `scores[0].category === 'hungry'`.
- Determinisme: dua pemanggilan dengan PCM sama → `toEqual` identik.
- `sampleRate` ≠ 16000 → throw.

**`storage/__tests__/history.test.ts`** (pakai `Storage` palsu/in-memory; tanpa jsdom)
- `loadHistory` pada storage kosong → `[]`.
- Tambah 60 entri → panjang 50, urut terbaru dulu, entri tertua terbuang.
- `deleteHistoryEntry` & `clearHistory` bekerja dan tertulis ke storage.
- JSON rusak / bukan array / item tidak lengkap → tidak crash, item invalid dibuang.
- `setItem` melempar error → `addHistoryEntry` mengembalikan `saved:false` dan tetap mengembalikan daftar.
- Serialisasi JSON tidak mengandung field audio (hanya field `HistoryEntry`).

### 12.2 Tes Komponen (disarankan, tidak wajib jika waktu terbatas)
- Render `App` (jsdom): 3 tab tampil, klik tab mengganti konten, disclaimer footer ada.
- `ResultCard` menerima `AnalysisResult` prototipe → label, badge, faktor, dan bar tampil; fallback `non_cry` tidak menampilkan bar/faktor.

### 12.3 Manual QA Checklist
1. Rekam di Chrome/Edge: izin diberikan → hasil muncul; izin ditolak → pesan `mic_denied`; rekam < 1 dtk → `too_short`; biarkan 10 dtk → auto-stop.
2. Unggah WAV, MP3, M4A, OGG masing-masing 2–8 dtk → hasil muncul; file 12 dtk → catatan 10 dtk pertama; file > 15 dtk / > 20 MB / teks `.txt` → error sesuai.
3. Rekam hening → hasil fallback `non_cry` tanpa bar.
4. Refresh halaman → riwayat bertahan; hapus satu, hapus semua, cek empty state.
5. DevTools Network: setelah load awal tidak ada request; tab Application → localStorage hanya JSON ringkasan.
6. Responsif 360 px, 768 px, 1280 px; navigasi keyboard penuh (Tab/Enter/Space/Escape untuk batal jika ada).
7. Tab Cara Kerja & disclaimer terbaca lengkap.

---

## 13. Error, Edge Case, dan Penanganannya

Semua pesan error tampil sebagai banner `role="alert"` di dekat input (kecuali disebut lain), berbahasa Indonesia.

| Kode | Kondisi | Pesan UI | Perilaku |
|---|---|---|---|
| `mic_denied` | `getUserMedia` gagal karena izin ditolak (`NotAllowedError`/`SecurityError`) | Izin mikrofon ditolak. Aktifkan izin mikrofon di browser lalu coba lagi. | Tetap idle; unggah tetap bisa |
| `mic_unavailable` | Tidak ada mikrofon / perangkat gagal (`NotFoundError`, `NotReadableError`, `OverconstrainedError`) | Mikrofon tidak ditemukan atau tidak dapat diakses. | Tetap idle |
| `record_unsupported` | `navigator.mediaDevices?.getUserMedia` atau `MediaRecorder` tidak ada | Perekam suara tidak didukung di browser ini. Gunakan fitur unggah audio. | Panel rekam dinonaktifkan; unggah tetap jalan |
| `too_short` | Durasi < 1,0 dtk (rekaman atau file) | Audio terlalu pendek (minimal 1 detik). | Rekaman/blob dibuang; file tetap di state idle |
| `too_long` | Durasi file > 15,0 dtk | Audio terlalu panjang (maksimal 15 detik). | Tetap idle |
| `file_too_large` | Ukuran file > 20 MB | Ukuran file maksimal 20 MB. | Tetap idle |
| `invalid_type` | `file.type` tidak diawali `audio/` dan ekstensi bukan salah satu dari `wav, mp3, m4a, mp4, aac, ogg, oga, webm, flac` | File yang dipilih bukan audio. | Tetap idle |
| `decode` | `decodeAudioData` gagal / melempar error | File audio tidak bisa dibaca. Coba file WAV, MP3, M4A, atau OGG. | Tetap idle |
| `unknown` | Exception tak terduga saat decode/analisis | Terjadi kesalahan. Coba lagi. | Tetap idle; detail di `console.error` |
| `history_storage_failed` | `addHistoryEntry` gagal menulis | Riwayat tidak dapat disimpan di browser ini. Hasil analisis tetap bisa dilihat. | Non-blocking; hasil tetap tampil |

Catatan edge case:
- **Audio hening / hanya noise:** bukan error — hasilnya `attention` dengan `fallbackReason: 'non_cry'`.
- **File 10–15 dtk:** dianalisis 10 dtk pertama; `truncated = durationSec > 10` → tampilkan `result.truncatedNote`.
- **Rekaman mikrofon terlalu pelan:** gate `isCryLike` menangani (hasil `non_cry`); `activityThresholdDb` adaptif terhadap `peakRmsDb` agar rekaman pelan tetap terbaca.
- **Klik ganda saat menganalisis:** diabaikan (guard `status === 'analyzing'`).
- **Pindah tab / unmount saat merekam:** `cancel()` otomatis (track dilepas, timer dibersihkan).
- **`AudioContext` dibuat saat user gesture** (klik rekam/unggah) agar tidak diblokir autoplay policy; tutup context yang tidak terpakai.
- **Object URL audio:** `URL.revokeObjectURL` saat hasil diganti/di-reset/unmount.
- **`crypto.randomUUID` tidak tersedia (konteks non-secure):** fallback `id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10)`.
- **`localStorage` diblokir (private mode ketat):** `loadHistory` → `[]`, `addHistoryEntry` → `saved:false`.

---

## 14. Privasi, Etika, dan Batasan

1. **Semua di perangkat:** decode, resample, ekstraksi fitur, dan scoring berjalan di browser. Tidak ada audio yang dikirim ke jaringan mana pun.
2. **Minimalisasi data:** hanya ringkasan hasil yang disimpan di `localStorage`; audio mentah tidak pernah disimpan. Riwayat dapat dihapus pengguna (satu per satu atau semua).
3. **Tanpa pihak ketiga:** tanpa analytics, ikon eksternal, font eksternal, atau cookie.
4. **Kejujuran komunikasi:** UI tidak boleh menyebut hasil sebagai "pasti", "akurasi", atau "diagnosis". Gunakan "estimasi", "kecocokan pola", "kemungkinan". Disclaimer (§8.5) wajib tampil di ResultCard dan Cara Kerja.
5. **Keselamatan:** bila bayi tampak sakit, sulit dihibur, demam, atau pengguna khawatir, arahkan ke tenaga kesehatan (sudah tercakup di `disclaimer.full`).
6. **Keterbatasan ilmiah:** pemetaan fitur akustik → arti tangisan adalah heuristik; jangan mengklaim validitas klinis. Vektor prototipe di §9.8 hanya untuk konsistensi aturan, bukan bukti akurasi.

---

## 15. Urutan Implementasi yang Disarankan

| Milestone | Isi | Selesai bila |
|---|---|---|
| **M1 — Scaffold & shell** | Vite + React + TS strict, `index.html`, global CSS token, `App.tsx` dengan 3 tab + header + footer disclaimer, `content/categories.ts` | `npm run dev` tampil, 3 tab bisa diklik |
| **M2 — Engine + tes** | `dsp.ts`, `features.ts`, `rules.ts`, `analyze.ts`, semua unit test engine | `npm test` hijau untuk dsp/features/rules/analyze |
| **M3 — Input audio** | `decode.ts`, `useRecorder.ts`, `RecorderPanel`, `UploadPanel`, `LevelMeter`, validasi & pemetaan error §13 | Rekam & unggah menghasilkan `pcm` yang siap dianalisis; semua error tampil benar |
| **M4 — Hasil analisis** | `ResultCard`, `ProbabilityBars`, `Disclaimer`, state analyzing/result, pemutar audio, tombol Analisis ulang | AC-05 & AC-06 terpenuhi |
| **M5 — Riwayat** | `storage/history.ts` + tes, `HistoryView`, integrasi simpan otomatis, hapus satu/semua, empty state | AC-07 terpenuhi |
| **M6 — Cara Kerja, polish, README** | `HowItWorksView`, responsive, aksesibilitas, copy deck final, README | AC-10, AC-11, AC-13, AC-14 terpenuhi |
| **M7 — Verifikasi akhir** | Jalankan seluruh AC, `npm run build`, `npm test`, cek manual QA §12.3 | Semua AC ✔ |

---

## 16. Definition of Done

- [ ] Semua file di §10.2 ada dan konsisten dengan struktur.
- [ ] `npm run build` sukses tanpa error TypeScript (strict, tanpa `any`).
- [ ] `npm test` hijau; semua unit test wajib §12.1 ada dan lulus.
- [ ] Semua Acceptance Criteria §11 terverifikasi (manual atau otomatis).
- [ ] Tidak ada request jaringan runtime; tidak ada audio di `localStorage`.
- [ ] Copy deck & disclaimer terpasang; halaman Cara Kerja lengkap.
- [ ] README menjelaskan install/run/test/build (termasuk catatan `npm.cmd`), arsitektur singkat, cara mengubah aturan, dan disclaimer.
- [ ] Tidak ada file nyasar (build artifact di `dist/` boleh ada setelah build, tapi tidak di-commit-logika; `.gitignore` mencakup `node_modules`, `dist`).

---

## 17. Asumsi & Keputusan Default

Keputusan kecil yang tidak ditanyakan ke pengguna dan diambil sebagai default; ubah hanya bila perlu dan catat di sini.

| Topik | Default |
|---|---|
| Nama aplikasi | **CrySense** (boleh diganti asal konsisten di UI, README, title) |
| Tema | Light theme saja; Bahasa Indonesia saja |
| Layout | Satu kolom, mobile-first, `max-width` 560 px (desktop 720 px) |
| Rekaman | Maks. 10 dtk, min. 1 dtk, auto-stop, auto-analisis saat berhenti |
| Upload | Maks. 20 MB, durasi 1–15 dtk, analisis 10 dtk pertama, WAV/MP3/M4A/OGG (sesuai kemampuan browser) |
| Riwayat | `localStorage`, key `crysense.history.v1`, maks. 50, tanpa audio, tanpa login |
| Error | Banner di dekat input; tidak menghapus ResultCard terakhir |
| Label persentase | "Kecocokan pola" (share kategori teratas), bukan probabilitas kebenaran |
| Riwayat saat fallback | Tetap disimpan seperti hasil lain (termasuk `non_cry`), sesuai keputusan "Riwayat analisis" |
| Drag & drop upload | Opsional (boleh dilewati) |
| Tes komponen | Disarankan; tidak wajib bila waktu terbatas, yang wajib adalah unit test engine + storage |

---

## Lampiran A — Jalur Pengembangan ML (Opsional, Di Luar Scope)

Dicatat untuk iterasi berikutnya bila akurasi rule-based dirasa kurang. **Jangan diimplementasikan pada versi ini.**

- **Dataset publik:** Donate-a-Cry (`Nooon/Donate_a_cry` di HuggingFace, 5 kelas: `belly_pain`, `burping`, `discomfort`, `hungry`, `tired`; ~457 rekaman; label lisensi MIT di HF) dan varian dengan kelas noise/silence/laugh (`mahmudulhasan01/baby_crying_sound`, ~600 MB, lisensi tidak jelas).
- **Model pra-latih (Apache-2.0, DistilHuBERT, ±95 MB, 5 kelas yang sama):**
  - `AmeerHesham/distilhubert-finetuned-baby_cry` — `HubertForSequenceClassification`, `id2label` 0 `belly_pain`, 1 `burping`, 2 `discomfort`, 3 `hungry`, 4 `tired`; input 16 kHz, ±10 dtk; dokumentasi lengkap.
  - `Wiam/distilhubert-finetuned-babycry-v7` — melaporkan akurasi eval 86,96% pada split internal dataset yang sama (bukan validasi eksternal).
- **Arsitektur yang dulu direkomendasikan (jika kelak memakai ML):** frontend tetap decode + resample ke 16 kHz mono di browser, lalu kirim WAV ke backend lokal Python (FastAPI + `transformers` + `torch`; di lingkungan ini tersedia `torch 2.16.0` & `transformers 5.27.1` untuk Python 3.15). Petakan 5 kelas ke label Indonesia; "Butuh perhatian / belum yakin" tetap menjadi fallback saat keyakinan model rendah atau audio bukan tangisan. Tetap bukan alat medis.
- **Alasan ditunda:** pengguna memilih rule-based 100% di browser (tanpa backend, tanpa unduhan model). Jalur ML hanya menambah nilai bila ada validasi pada data nyata.

---

## Lampiran B — Ringkasan Cepat untuk Agen Eksekutor

1. Baca §2, §5, §7, §8.5, §9, §10 — itu kontrak implementasi.
2. Scaffold Vite + React + TS di root proyek (`D:\Project Opencode\Test2`), lalu implementasikan engine lebih dulu (M2) karena murni TS dan bisa dites tanpa browser.
3. Ikuti angka aturan & konstanta di §9 **apa adanya**; jangan mengarang ambang baru di komponen.
4. Semua teks UI mengikuti copy deck §8.5 (bahasa Indonesia) dan disclaimer wajib.
5. Sebelum selesai: jalankan `npm.cmd test` dan `npm.cmd run build`, lalu verifikasi AC §11 dan manual QA §12.3.




