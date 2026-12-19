/**
 * Katalog Toko Zavora: barang untuk profil dan rumah. Gambar barang ada di
 * kode (bingkai: Bingkai.tsx, latar: Latar.tsx, efek: globals.css, benda:
 * rumah/benda.tsx, stiker: tata/Hiasan), sedangkan harga, stok, dan jumlah
 * terjual dipegang tabel toko_barang (migrasi 003). Daftar di bawah dan
 * baris INSERT migrasi harus sama; toko.test.ts menjaganya.
 *
 * Barang biasa di rumah (tanaman, kucing, rak buku, ...) gratis dan tidak
 * ada di sini. Toko berisi yang langka: tiap pembeli mendapat nomor seri,
 * dan barang terbatas punya stok yang tidak akan ditambah.
 */

export const KELANGKAAN = {
  biasa: { label: "Biasa", warna: "#8a8c96" },
  langka: { label: "Langka", warna: "#3b82f6" },
  epik: { label: "Epik", warna: "#8b5cf6" },
  legenda: { label: "Legenda", warna: "#e8a317" },
} as const;
export type Kelangkaan = keyof typeof KELANGKAAN;

export const JENIS_BARANG = {
  bingkai: "Bingkai avatar",
  latar: "Latar profil",
  efek: "Efek nama",
  benda: "Benda rumah",
  stiker: "Stiker",
} as const;
export type JenisBarang = keyof typeof JENIS_BARANG;

export interface Barang {
  id: string;
  jenis: JenisBarang;
  nama: string;
  deskripsi: string;
  kelangkaan: Kelangkaan;
  /** harga dalam Koin Zavora */
  harga: number;
  /** null = tidak terbatas; angka = edisi terbatas, tidak pernah ditambah */
  stok: number | null;
  /** hue utama untuk kartu toko */
  hue: number;
}

export const SALDO_AWAL = 500;

export const KATALOG: Barang[] = [
  // bingkai avatar
  { id: "bingkai-monstera", jenis: "bingkai", nama: "Daun Monstera", deskripsi: "Tiga helai daun yang memeluk fotomu.", kelangkaan: "langka", harga: 120, stok: null, hue: 130 },
  { id: "bingkai-neon", jenis: "bingkai", nama: "Lingkar Neon", deskripsi: "Cincin neon yang berdenyut pelan, cocok untuk profil malam.", kelangkaan: "langka", harga: 140, stok: null, hue: 300 },
  { id: "bingkai-kawung", jenis: "bingkai", nama: "Cincin Kawung Emas", deskripsi: "Motif kawung emas mengelilingi avatar.", kelangkaan: "langka", harga: 150, stok: null, hue: 42 },
  { id: "bingkai-mahkota", jenis: "bingkai", nama: "Mahkota Kertas", deskripsi: "Mahkota lipat dari kertas warna. Sedikit miring, sengaja.", kelangkaan: "epik", harga: 280, stok: null, hue: 48 },
  { id: "bingkai-orbit", jenis: "bingkai", nama: "Orbit Planet", deskripsi: "Satu bulan kecil mengorbit fotomu tanpa henti.", kelangkaan: "epik", harga: 320, stok: null, hue: 262 },
  { id: "bingkai-garuda", jenis: "bingkai", nama: "Sayap Garuda", deskripsi: "Sepasang sayap poligon emas. Hanya 100 yang pernah dibuat.", kelangkaan: "legenda", harga: 900, stok: 100, hue: 38 },
  // latar profil
  { id: "latar-hujan", jenis: "latar", nama: "Hujan Kota", deskripsi: "Garis hujan yang jatuh pelan di belakang profilmu.", kelangkaan: "langka", harga: 160, stok: null, hue: 210 },
  { id: "latar-bintang", jenis: "latar", nama: "Bintang Jatuh", deskripsi: "Langit malam dengan bintang yang sesekali melintas.", kelangkaan: "epik", harga: 260, stok: null, hue: 250 },
  { id: "latar-aurora", jenis: "latar", nama: "Aurora Bergerak", deskripsi: "Cahaya utara yang bergeser perlahan, mengikuti warna aksenmu.", kelangkaan: "epik", harga: 300, stok: null, hue: 160 },
  { id: "latar-mega", jenis: "latar", nama: "Mega Mendung", deskripsi: "Motif awan Cirebon yang bergerak. Edisi 150.", kelangkaan: "legenda", harga: 750, stok: 150, hue: 205 },
  // efek nama
  { id: "efek-kilau", jenis: "efek", nama: "Kilau Emas", deskripsi: "Namamu berkilau seperti foil emas.", kelangkaan: "langka", harga: 120, stok: null, hue: 45 },
  { id: "efek-neon", jenis: "efek", nama: "Neon", deskripsi: "Nama bercahaya seperti papan neon warung kopi.", kelangkaan: "langka", harga: 140, stok: null, hue: 320 },
  { id: "efek-pelangi", jenis: "efek", nama: "Pelangi", deskripsi: "Gradasi pelangi yang mengalir di namamu.", kelangkaan: "epik", harga: 240, stok: null, hue: 0 },
  { id: "efek-glitch", jenis: "efek", nama: "Glitch", deskripsi: "Sedikit rusak, banyak gaya.", kelangkaan: "epik", harga: 260, stok: null, hue: 180 },
  // benda rumah
  { id: "benda-lampu-lava", jenis: "benda", nama: "Lampu Lava", deskripsi: "Gumpalan hangat yang naik turun di meja.", kelangkaan: "langka", harga: 160, stok: null, hue: 12 },
  { id: "benda-bola-disko", jenis: "benda", nama: "Bola Disko", deskripsi: "Berputar dan menebar titik cahaya di dinding.", kelangkaan: "langka", harga: 180, stok: null, hue: 220 },
  { id: "benda-piringan-emas", jenis: "benda", nama: "Piringan Emas", deskripsi: "Penghargaan piringan emas untuk dinding studio.", kelangkaan: "langka", harga: 200, stok: null, hue: 45 },
  { id: "benda-akuarium", jenis: "benda", nama: "Akuarium", deskripsi: "Tiga ikan kecil yang tidak pernah bosan berenang.", kelangkaan: "epik", harga: 300, stok: null, hue: 195 },
  { id: "benda-arkade", jenis: "benda", nama: "Mesin Arkade", deskripsi: "Layarnya menyala, permainannya rahasia.", kelangkaan: "epik", harga: 340, stok: null, hue: 280 },
  { id: "benda-garuda-piksel", jenis: "benda", nama: "Garuda Piksel", deskripsi: "Patung garuda 8-bit. Edisi 200.", kelangkaan: "epik", harga: 360, stok: 200, hue: 40 },
  { id: "benda-bonsai-emas", jenis: "benda", nama: "Bonsai Emas", deskripsi: "Bonsai berdaun emas yang berkilau. Edisi 100.", kelangkaan: "legenda", harga: 800, stok: 100, hue: 50 },
  { id: "benda-kucing-kosmik", jenis: "benda", nama: "Kucing Kosmik", deskripsi: "Kucing berbulu galaksi. Hanya 50 di seluruh Zavora.", kelangkaan: "legenda", harga: 1000, stok: 50, hue: 265 },
  // stiker untuk blok Hiasan
  { id: "stiker-zavora", jenis: "stiker", nama: "Stiker Zavora", deskripsi: "Simbol Zavora untuk ditempel di mana saja.", kelangkaan: "biasa", harga: 30, stok: null, hue: 262 },
  { id: "stiker-kucing", jenis: "stiker", nama: "Kucing Tidur", deskripsi: "Kucing oren yang tertidur di pojok profilmu.", kelangkaan: "biasa", harga: 40, stok: null, hue: 28 },
  { id: "stiker-batik", jenis: "stiker", nama: "Bintang Batik", deskripsi: "Bintang delapan bermotif parang.", kelangkaan: "langka", harga: 100, stok: null, hue: 30 },
  { id: "stiker-holo", jenis: "stiker", nama: "Permata Holo", deskripsi: "Permata hologram yang berganti warna saat digulir.", kelangkaan: "epik", harga: 220, stok: null, hue: 290 },
];

export const barangById = (id: string | null | undefined) => (id ? KATALOG.find((b) => b.id === id) : undefined);

/** Barang yang dimiliki akun contoh (mode showcase), supaya profil contoh bisa memamerkannya. */
export const SEED_MILIK: Record<string, { id: string; serial: number }[]> = {
  raka: [{ id: "bingkai-orbit", serial: 12 }, { id: "efek-kilau", serial: 88 }, { id: "benda-kucing-kosmik", serial: 7 }, { id: "stiker-holo", serial: 41 }],
  dita: [{ id: "latar-aurora", serial: 31 }, { id: "bingkai-neon", serial: 154 }, { id: "benda-piringan-emas", serial: 19 }, { id: "efek-neon", serial: 77 }],
  sekar: [{ id: "latar-mega", serial: 3 }, { id: "bingkai-kawung", serial: 22 }, { id: "benda-bonsai-emas", serial: 9 }, { id: "stiker-batik", serial: 60 }],
  bima: [{ id: "benda-arkade", serial: 5 }, { id: "benda-garuda-piksel", serial: 14 }, { id: "efek-glitch", serial: 2 }, { id: "latar-bintang", serial: 67 }],
  nadia: [{ id: "bingkai-mahkota", serial: 18 }, { id: "efek-pelangi", serial: 33 }, { id: "benda-bola-disko", serial: 101 }],
};
