/**
 * Susunan kartu yang selalu pas dengan wadahnya: N kartu dengan bobot berbeda
 * mengisi persegi W×H tanpa sisa dan tanpa gulir, berapa pun jumlahnya.
 *
 * Caranya seperti membelah kertas: deret kartu dibelah dua (tegak atau
 * mendatar) menurut bobotnya, lalu tiap belahan dibelah lagi. Dari beberapa
 * titik belah dipilih yang membuat tiap kartu paling dekat dengan bentuk
 * favoritnya (musik melebar, TikTok tegak). Murni dan deterministik, jadi
 * hasil server dan klien sama.
 */

export interface Bagian {
  /** luas relatif */
  bobot: number;
  /** lebar : tinggi yang paling enak untuk kartu ini */
  rasio: number;
}
export interface Kotak {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Di bawah ukuran ini kartu tidak terbaca lagi. */
const MIN_W = 64;
const MIN_H = 48;

function biaya(k: Kotak, b: Bagian) {
  if (k.w <= 0 || k.h <= 0) return 1e6;
  const beda = Math.log(k.w / k.h / b.rasio);
  const sempit = Math.max(0, MIN_W - k.w) / MIN_W + Math.max(0, MIN_H - k.h) / MIN_H;
  // kartu yang kaya isi (lagu, video, foto) dibela supaya tetap cukup tinggi untuk menampilkannya
  const kaya = b.bobot >= 2 ? Math.max(0, 170 - k.h) / 170 + Math.max(0, 200 - k.w) / 200 : 0;
  return beda * beda * b.bobot + sempit * 12 + kaya * 2;
}

export function susun(daftar: Bagian[], W: number, H: number, gap = 10): Kotak[] {
  const n = daftar.length;
  if (!n) return [];
  const awal = [0];
  for (const b of daftar) awal.push(awal[awal.length - 1] + b.bobot);
  const jumlah = (i: number, j: number) => awal[j] - awal[i];
  // makin banyak kartu, makin sedikit titik belah yang dicoba: biaya tetap kecil
  const cabang = n <= 7 ? 6 : n <= 12 ? 3 : n <= 24 ? 2 : 1;

  const belah = (i: number, j: number, k: Kotak): { biaya: number; kotak: Kotak[] } => {
    if (j - i === 1) return { biaya: biaya(k, daftar[i]), kotak: [k] };
    const total = jumlah(i, j);
    const titik = Array.from({ length: j - i - 1 }, (_, t) => i + 1 + t)
      .sort((a, b) => Math.abs(jumlah(i, a) / total - 0.5) - Math.abs(jumlah(i, b) / total - 0.5) || a - b)
      .slice(0, cabang);
    let terbaik: { biaya: number; kotak: Kotak[] } | null = null;
    for (const t of titik) {
      const f = jumlah(i, t) / total;
      for (const tegak of [true, false]) {
        const sisi = tegak ? k.w : k.h;
        const g = Math.min(gap, sisi * 0.2);
        const a = (sisi - g) * f;
        const satu: Kotak = tegak ? { ...k, w: a } : { ...k, h: a };
        const dua: Kotak = tegak ? { ...k, x: k.x + a + g, w: sisi - g - a } : { ...k, y: k.y + a + g, h: sisi - g - a };
        const L = belah(i, t, satu);
        if (terbaik && L.biaya >= terbaik.biaya) continue;
        const R = belah(t, j, dua);
        const b = L.biaya + R.biaya;
        if (!terbaik || b < terbaik.biaya - 1e-9) terbaik = { biaya: b, kotak: [...L.kotak, ...R.kotak] };
      }
    }
    return terbaik!;
  };
  return belah(0, n, { x: 0, y: 0, w: W, h: H }).kotak;
}

/** Tinggi yang nyaman bila wadahnya boleh memanjang (HP, halaman tautan). */
export function tinggiIdeal(daftar: Bagian[], W: number, luasSatuan = 17_000) {
  const luas = daftar.reduce((s, b) => s + b.bobot * luasSatuan, 0);
  return Math.round(Math.max(96, luas / Math.max(1, W)));
}
