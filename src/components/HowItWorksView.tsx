import { COPY } from '../content/categories';
import { Disclaimer } from './Disclaimer';

const HOW_STEPS: readonly string[] = [
  'Audio diproses sepenuhnya di browser Anda — tidak ada yang dikirim ke server.',
  'Sinyal diubah ke mono 16 kHz, lalu dipecah menjadi frame 40 ms untuk menghitung fitur akustik: nada dasar (f0), variasi nada, harmonisitas, pusat spektrum, kekuatan suara, serta pola ledakan dan jeda tangis.',
  'Fitur dicocokkan dengan aturan skor untuk 5 kategori: lapar, kantuk, tidak nyaman, sakit perut, dan perlu sendawa/gas.',
  'Jika bukti terlalu lemah atau audio bukan tangisan, hasilnya "Butuh perhatian / belum yakin".',
  'Aturan disusun dari ciri akustik umum tangisan bayi dan belum diuji secara klinis. Anggap sebagai petunjuk, bukan diagnosis.',
];

const FEATURES: readonly string[] = [
  'Nada dasar (f0, Hz) dan variasinya (semitone)',
  'Harmonisitas (seberapa "murni/berdengung" suara)',
  'Pusat spektrum (Hz) — menggambarkan terang/rendahnya warna suara',
  'Variasi kekuatan suara (dB)',
  'Jumlah, kecepatan, durasi, dan keteraturan ledakan tangis, serta proporsi jeda',
];

const LIMITATIONS: readonly string[] = [
  'Bukan alat medis; tidak ada akurasi klinis yang diklaim.',
  'Hasil dipengaruhi jarak mikrofon, kebisingan, dan kualitas rekaman.',
  'Satu rekaman diasumsikan berisi satu bayi; suara lain dapat mengganggu.',
  '"Butuh perhatian / belum yakin" adalah fallback, bukan hasil klasifikasi langsung.',
];

const PRIVACY: readonly string[] = [
  'Audio tidak pernah diunggah dan tidak disimpan.',
  'Riwayat hanya menyimpan ringkasan hasil (kategori, skor, fitur) di localStorage browser ini.',
  'Tidak ada analytics atau pihak ketiga.',
];

export function HowItWorksView() {
  return (
    <section className="stack" aria-labelledby="how-title">
      <h2 id="how-title" className="view-title">
        {COPY.tabHow}
      </h2>

      <article className="card prose">
        <h3>Cara kerja</h3>
        <ol>
          {HOW_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </article>

      <article className="card prose">
        <h3>Fitur yang dihitung</h3>
        <ul>
          {FEATURES.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>

      <article className="card prose">
        <h3>Keterbatasan</h3>
        <ul>
          {LIMITATIONS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>

      <article className="card prose">
        <h3>Privasi</h3>
        <ul>
          {PRIVACY.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>

      <article className="card prose">
        <h3>Disclaimer</h3>
        <Disclaimer />
      </article>
    </section>
  );
}
