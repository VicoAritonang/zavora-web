import type { Creator, Karya } from "@/lib/core/types";
import type { GalaxyThemeId, PlanetLook } from "@/lib/galaksi/types";

/**
 * Langit komunitas: satu Ruang, satu galaksi milik sendiri.
 *
 *   Bintang   tiap anggota menyalakan satu per hari: kabar pendek, atau
 *             sinyal minta bantuan. Karya yang terbit di Ruang ikut menyala
 *             sendiri. Orang lain menyinari bintang tanpa kata.
 *   Rasi      satu bentuk dikerjakan bergiliran; titik ke-n menjawab
 *             titik sebelumnya. Yang selesai tinggal selamanya di langit.
 *   Cahaya    jumlah semua kegiatan pekan ini, target bersama satu Ruang.
 *             Tidak ada papan peringkat perorangan.
 */

export type JenisBintang = "kabar" | "karya" | "sinyal";

export interface Bintang {
  id: string;
  handle: string;
  /** ISO */
  dibuat: string;
  /** tanggal WIB yyyy-mm-dd */
  hari: string;
  jenis: JenisBintang;
  kalimat: string;
  karya?: string;
  x: number;
  y: number;
  /** indeks RASA_DIMS */
  warna: number;
  sinar: number;
  /** handle yang menawarkan bantuan pada sinyal ini */
  bantu: string[];
  terjawab?: boolean;
  /** karya yang terbit di Ruang: menyala sendiri, tidak bisa dihapus dari langit */
  otomatis?: boolean;
  /** karya sematan host */
  sematan?: boolean;
}

export interface TitikRasi {
  urut: number;
  handle: string;
  kalimat: string;
  karya?: string;
  dibuat: string;
}

export interface Rasi {
  id: string;
  bentuk: string;
  judul: string;
  ajakan: string;
  jumlah: number;
  pembuka?: string;
  dibuat: string;
  selesai?: string;
  titik: TitikRasi[];
}

export interface Pekan {
  cahaya: number;
  target: number;
  lalu: number;
}

export interface LangitMeta {
  ruang: string;
  ruangNama: string;
  hue: number;
  anggota: number;
  nama: string;
  kalimat: string;
  tema: GalaxyThemeId;
  look: PlanetLook;
  sematan: string[];
}

export interface Langit extends LangitMeta {
  bintang: Bintang[];
  rasi: Rasi[];
  pekan: Pekan;
  /** kreator & karya yang hanya ada di database, didaftarkan ke katalog klien */
  kreator: Creator[];
  karya: Karya[];
}

export type Aksi =
  | { aksi: "nyala"; jenis: "kabar" | "sinyal"; kalimat: string; karya?: string; x: number; y: number; warna: number }
  | { aksi: "padam"; bintang: string }
  | { aksi: "sinar"; bintang: string; on: boolean; bantu?: boolean }
  | { aksi: "terjawab"; bintang: string }
  | { aksi: "rasi-buka"; bentuk: string; judul: string; ajakan: string }
  | { aksi: "rasi-isi"; rasi: string; urut: number; kalimat: string; karya?: string }
  | { aksi: "rasi-tutup"; rasi: string };

export const BATAS = { kalimat: 140, bintang: 260, hariTampil: 120, rasi: 8, sinyalHari: 3, sematan: 12 } as const;
