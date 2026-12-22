import type { Jam } from "@/lib/core/types";
import type { PrefDunia } from "../store";

/**
 * Trend mana yang mewarnai aplikasi. Aturannya:
 *  - harus masuk akun, dan temanya tidak dimatikan;
 *  - pilihan sendiri menang selama Trend itu masih diikuti, atau sudah
 *    selesai (Trend lama tidak bisa diikuti lagi, tapi suasananya boleh dipakai);
 *  - tanpa pilihan: Trend yang sedang berlangsung, lalu yang terakhir diikuti.
 */
export function pilihDunia(diikuti: string[], pref: PrefDunia, jams: Jam[], masuk: boolean): Jam | null {
  if (!masuk || !pref.aktif) return null;
  const cari = (slug: string) => jams.find((j) => j.slug === slug);
  if (pref.slug) {
    const j = cari(pref.slug);
    if (j && (j.status === "selesai" || diikuti.includes(j.slug))) return j;
  }
  const ikut = diikuti.map(cari).filter((j): j is Jam => !!j);
  return ikut.find((j) => j.status === "berlangsung") ?? ikut[ikut.length - 1] ?? null;
}

const HALAMAN_TAUTAN = /^\/(?:@|%40|u\/)[^/]+\/[^/]+\/?$/;

/**
 * Seberapa jauh tema masuk ke sebuah halaman:
 *  penuh  = pemandangan + efek + warna;
 *  efek   = halaman yang punya panggung sendiri (3D, halaman tautan): warna dan partikel saja;
 *  tidak  = Studio Hours, yang punya suasananya sendiri.
 */
export function cakupanDunia(path: string): "penuh" | "efek" | "tidak" {
  if (path === "/studio-hours" || path.startsWith("/studio-hours/")) return "tidak";
  if (path.startsWith("/imersif") || path.startsWith("/galaksi/") || HALAMAN_TAUTAN.test(path)) return "efek";
  return "penuh";
}
