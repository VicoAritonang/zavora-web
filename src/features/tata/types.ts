/**
 * Tata Profil: profil sebagai papan yang disusun sendiri, seperti base di
 * game strategi. Satu dokumen JSON per akun (tabel profil_tata, migrasi 003):
 * gaya (warna, huruf, latar, kartu, animasi) + blok di kisi 12 kolom +
 * tatanan rumah sampai tingkat benda. Modul ini hanya tipe dan konstanta
 * (tanpa Zod), supaya halaman publik tidak ikut memuat validator.
 */

import type { RumahConfig } from "@/features/rumah/config";

export const COLS = 12;
export const ROW_PX = 40;
export const GAP_PX = 12;
export const MAX_BLOK = 32;
export const MAX_ROWS = 160;

// ── Gaya ────────────────────────────────────────────────────────────

export const FONTS = {
  fraunces: { label: "Fraunces", css: "var(--font-fraunces)", kind: "serif" },
  instrument: { label: "Instrument Serif", css: "var(--font-instrument)", kind: "serif" },
  dmserif: { label: "DM Serif", css: "var(--font-dmserif)", kind: "serif" },
  manrope: { label: "Manrope", css: "var(--font-manrope)", kind: "sans" },
  grotesk: { label: "Space Grotesk", css: "var(--font-grotesk)", kind: "sans" },
  bricolage: { label: "Bricolage", css: "var(--font-bricolage)", kind: "sans" },
  syne: { label: "Syne", css: "var(--font-syne)", kind: "sans" },
  unbounded: { label: "Unbounded", css: "var(--font-unbounded)", kind: "sans" },
  mono: { label: "JetBrains Mono", css: "var(--font-mono)", kind: "mono" },
  caveat: { label: "Caveat (tulisan tangan)", css: "var(--font-caveat)", kind: "hand" },
  piksel: { label: "Silkscreen (piksel)", css: "var(--font-piksel)", kind: "pixel" },
} as const;
export type FontId = keyof typeof FONTS;

export const KARTU = {
  datar: "Datar",
  garis: "Garis",
  kaca: "Kaca",
  bayang: "Bayangan",
  brutal: "Brutal",
  tanpa: "Tanpa kartu",
} as const;
export type KartuId = keyof typeof KARTU;

export const POLA = {
  polos: { label: "Polos", toko: null },
  titik: { label: "Titik", toko: null },
  kisi: { label: "Kisi", toko: null },
  garis: { label: "Garis miring", toko: null },
  gelombang: { label: "Gelombang", toko: null },
  faset: { label: "Faset low-poly", toko: null },
  kawung: { label: "Kawung", toko: null },
  gradasi: { label: "Gradasi", toko: null },
  // latar dari toko (harus dimiliki)
  aurora: { label: "Aurora Bergerak", toko: "latar-aurora" },
  hujan: { label: "Hujan Kota", toko: "latar-hujan" },
  bintang: { label: "Bintang Jatuh", toko: "latar-bintang" },
  mega: { label: "Mega Mendung", toko: "latar-mega" },
} as const;
export type PolaId = keyof typeof POLA;

export const ANIMASI = { naik: "Naik pelan", pudar: "Memudar", bertahap: "Bertahap", skala: "Membesar", tanpa: "Tanpa" } as const;
export type AnimasiId = keyof typeof ANIMASI;

export const AMBIEN = { tanpa: "Tanpa", poligon: "Poligon melayang", kunang: "Kunang-kunang", salju: "Butiran" } as const;
export type AmbienId = keyof typeof AMBIEN;

export const EFEK_NAMA = {
  tanpa: { label: "Tanpa", toko: null },
  garis: { label: "Bergaris bawah", toko: null },
  kilau: { label: "Kilau Emas", toko: "efek-kilau" },
  pelangi: { label: "Pelangi", toko: "efek-pelangi" },
  neon: { label: "Neon", toko: "efek-neon" },
  glitch: { label: "Glitch", toko: "efek-glitch" },
} as const;
export type EfekNamaId = keyof typeof EFEK_NAMA;

export interface Warna {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  line: string;
}

export interface Tema {
  preset: string;
  warna: Warna;
  huruf: { judul: FontId; isi: FontId };
  /** px, 0–32 */
  radius: number;
  kartu: KartuId;
  latar: { pola: PolaId; warna: string; kuat: number };
  animasi: AnimasiId;
  ambien: AmbienId;
  /** id barang toko berjenis bingkai, atau null */
  bingkai: string | null;
  efekNama: EfekNamaId;
  lebar: "normal" | "lebar";
}

// ── Blok ────────────────────────────────────────────────────────────

export const JENIS = {
  identitas: { label: "Identitas", hint: "Nama, bio, tombol ikuti", min: [4, 5], def: [7, 9] },
  kartunama: { label: "Kartu Kreator", hint: "Kartu dua sisi dengan segel milikmu sendiri", min: [3, 8], def: [5, 9] },
  proyek: { label: "Proyek", hint: "Panggung untuk hal yang kamu bangun", min: [4, 7], def: [12, 9] },
  tautan: { label: "Tautan", hint: "Kartu Spotify, Instagram, dan 18 lainnya", min: [3, 3], def: [12, 8] },
  buka: { label: "Terbuka untuk", hint: "Komisi, kolaborasi, atau pekerjaan", min: [3, 4], def: [5, 6] },
  angka: { label: "Angka", hint: "Capaian yang bisa kamu ceritakan", min: [3, 3], def: [7, 4] },
  alat: { label: "Alat", hint: "Yang kamu pakai setiap hari", min: [3, 3], def: [12, 4] },
  tanya: { label: "Tanya jawab", hint: "Pertanyaan yang sering kamu dapat", min: [3, 5], def: [5, 6] },
  waktu: { label: "Waktu", hint: "Jam dan langit di kotamu sekarang", min: [3, 4], def: [4, 5] },
  rumah: { label: "Rumah", hint: "Empat ruangan yang bisa dikunjungi", min: [6, 8], def: [12, 15] },
  karya: { label: "Karya", hint: "Semua karya, pilihan, atau Jejak", min: [3, 4], def: [12, 11] },
  favorit: { label: "Empat Favorit", hint: "Karya yang membentukmu", min: [4, 4], def: [12, 6] },
  pengaruh: { label: "Pengaruh", hint: "Kreator yang membentuk caramu berkarya", min: [3, 4], def: [6, 7] },
  kurasi: { label: "Kurasi", hint: "Album karya pilihanmu, dari siapa saja", min: [4, 5], def: [6, 10] },
  teks: { label: "Teks", hint: "Manifesto, cerita, atau kutipan", min: [2, 2], def: [6, 5] },
  sedang: { label: "Sedang", hint: "Mengerjakan, mendengarkan, membaca", min: [3, 4], def: [5, 6] },
  perjalanan: { label: "Perjalanan", hint: "Tonggak penting, tahun demi tahun", min: [3, 4], def: [6, 8] },
  etalase: { label: "Etalase", hint: "Barang langka koleksimu", min: [3, 4], def: [6, 7] },
  pemutar: { label: "Pemutar", hint: "Lagu, album, atau video", min: [3, 4], def: [6, 8] },
  hiasan: { label: "Hiasan", hint: "Bentuk poligon atau stiker", min: [1, 1], def: [3, 3] },
  signal: { label: "Signal", hint: "Minggu berkarya, kritik berguna", min: [3, 2], def: [6, 4] },
  crew: { label: "Crew & Ruang", hint: "Tim dan komunitas", min: [3, 3], def: [6, 6] },
} as const;
export type Jenis = keyof typeof JENIS;

export const MOTIF = { graf: "Graf", alir: "Alur", perisai: "Perisai", data: "Grafik", obrolan: "Obrolan", orbit: "Orbit", surya: "Surya", peta: "Peta" } as const;
export type MotifId = keyof typeof MOTIF;

export const BAHAN = { holo: "Holo", emas: "Emas", tinta: "Tinta", kertas: "Kertas" } as const;
export type BahanId = keyof typeof BAHAN;

export const STATUS_BUKA = { terbuka: "Terbuka untuk", selektif: "Pilih-pilih, tapi boleh dicoba", penuh: "Sedang penuh" } as const;
export type StatusBuka = keyof typeof STATUS_BUKA;

export const ZONA = {
  wib: { label: "WIB", iana: "Asia/Jakarta", kota: "Indonesia bagian barat" },
  wita: { label: "WITA", iana: "Asia/Makassar", kota: "Indonesia bagian tengah" },
  wit: { label: "WIT", iana: "Asia/Jayapura", kota: "Indonesia bagian timur" },
} as const;
export type ZonaId = keyof typeof ZONA;

export interface ItemProyek {
  judul: string;
  ringkas: string;
  peran: string;
  tahun: string;
  alat: string[];
  url: string;
  warna: string;
  motif: MotifId;
}

export interface GayaBlok {
  /** warna latar kartu blok; null = ikut tema */
  latar?: string | null;
  tinta?: string | null;
  kartu?: KartuId | null;
  /** judul kecil di atas blok; kosong = tanpa judul */
  judul?: string;
  rata?: "kiri" | "tengah";
}

export interface IsiMap {
  identitas: { varian: "poster" | "tengah" | "ringkas"; tagline?: string };
  kartunama: { peran: string; keahlian: string[]; catatan: string; bahan: BahanId };
  proyek: { items: ItemProyek[]; tampilan: "panggung" | "daftar" };
  buka: { status: StatusBuka; untuk: string[]; catatan: string; url: string; ajakan: string };
  angka: { items: { nilai: string; label: string }[] };
  alat: { items: string[]; tampilan: "pita" | "awan" };
  tanya: { items: { t: string; j: string }[] };
  waktu: { kota: string; zona: ZonaId; catatan: string };
  tautan: { tampilan: "ubin" | "ikon" | "daftar"; halaman: boolean };
  rumah: Record<string, never>;
  karya: { sumber: "semua" | "pilihan" | "jejak"; ids: string[]; tampilan: "kisi" | "masonry" | "pita"; kolom: number };
  favorit: { ids: string[]; jumlah: number };
  pengaruh: { items: { handle: string; catatan: string }[] };
  kurasi: { judul: string; deskripsi: string; ids: string[] };
  teks: { isi: string; ukuran: "kecil" | "sedang" | "besar" | "raksasa"; gaya: "biasa" | "kutipan" | "manifesto" };
  sedang: { mengerjakan: string; mendengarkan: string; membaca: string; belajar: string };
  perjalanan: { items: { tahun: string; teks: string }[] };
  etalase: { ids: string[] };
  pemutar: { url: string };
  hiasan: { bentuk: string; warna: string; putar: number; gerak: "diam" | "melayang" | "berputar" | "berdenyut"; teks: string };
  signal: Record<string, never>;
  crew: Record<string, never>;
}

export type Blok = {
  [J in Jenis]: { id: string; jenis: J; x: number; y: number; w: number; h: number; gaya: GayaBlok; isi: IsiMap[J] };
}[Jenis];

// ── Rumah tingkat benda ─────────────────────────────────────────────

export type RuangId = "studio" | "galeri" | "piala" | "tamu";

export interface Elemen {
  id: string;
  ruang: RuangId;
  /** id katalog benda (features/rumah/benda.tsx) */
  benda: string;
  /** koordinat kanvas ruangan 1000 × 625, titik jangkar di dasar-tengah benda */
  x: number;
  y: number;
  /** skala 0.3–2.5 */
  s: number;
  flip: boolean;
  /** hue 0–360 untuk benda berwarna */
  hue: number;
  varian: number;
  lapis: "belakang" | "depan";
  teks?: string;
}

export type RumahDoc = Partial<Omit<RumahConfig, "dekor">> & { elemen?: Elemen[] };

export interface ProfilDoc {
  v: 1;
  tema: Tema;
  blok: Blok[];
  rumah: RumahDoc;
  /** @handle sumber bila tata letak ini hasil tiru (kredit) */
  tiruDari?: string | null;
}

export const isHex = (s: unknown): s is string => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
