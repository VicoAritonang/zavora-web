import type { SocialPlatform } from "@/lib/core/types";

/**
 * Kartu tautan profil: data publik sebuah akun/karya di platform lain,
 * diambil server dari satu URL. Semua kolom opsional kecuali nama, karena
 * tiap platform membuka data yang berbeda (atau menolak sama sekali).
 */

export type JenisKartu = "profil" | "artis" | "album" | "playlist" | "lagu" | "acara" | "video" | "situs";

export interface ItemKartu {
  judul: string;
  sub?: string;
  /** kunci R2 `pub/kartu/…` di penyimpanan; URL bertanda tangan setelah dibaca */
  gambar?: string;
  url?: string;
  /** detik */
  durasi?: number;
  /** "434,8 rb" tayangan, "★ 120" */
  angka?: string;
  warna?: string;
}

export interface KartuData {
  platform: SocialPlatform;
  url: string;
  jenis: JenisKartu;
  nama: string;
  akun?: string;
  bio?: string;
  gambar?: string;
  sampul?: string;
  angka?: { label: string; nilai: string }[];
  item?: ItemKartu[];
  /** warna khas dari platform (mis. sampul album di Spotify) */
  warna?: string;
  terverifikasi?: boolean;
  /** kreator contoh: isinya dari karya di Zavora, bukan dari platform itu */
  contoh?: boolean;
  diambil: string;
}

export type AlasanGagal = "ditolak" | "tidak-ada" | "gagal";

export const BATAS_ITEM = 6;
