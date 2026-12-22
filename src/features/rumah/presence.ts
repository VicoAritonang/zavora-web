import { residentsAt } from "@/features/studio/residents";
import { TEMPAT } from "@/lib/studio/protocol";
import { hashString } from "@/lib/utils";

/**
 * Di mana penghuni rumah sekarang. Kreator yang duduk di tempat umum Studio
 * Hours terlihat bekerja di mejanya; yang sedang istirahat bersantai di ruang
 * tamu. Dihitung dari jam dinding (sama seperti Studio Hours), jadi semua
 * pengunjung melihat keadaan yang sama tanpa server.
 */
export type Presence =
  | { state: "fokus"; task: string; studio?: string }
  | { state: "santai"; task: string; studio?: string }
  | { state: "keluar" };

/**
 * Akun sungguhan: pengunjung melihat posisi yang dipilih pemiliknya di
 * Dekorasi. Tidak ada kabar yang dikarang tentang orang yang nyata.
 */
export const presenceAkun = (posisi: "meja" | "sofa"): Presence => (posisi === "meja" ? { state: "fokus", task: "di meja kerja" } : { state: "santai", task: "bersantai" });

const SLOT_MS = 9 * 60_000;

export function presenceOf(handle: string, now: number): Presence {
  for (const t of TEMPAT) {
    const r = residentsAt(t.id, now).find((x) => x.handle === handle);
    if (r) return r.status === "fokus" ? { state: "fokus", task: r.task, studio: t.name } : { state: "santai", task: "rehat sebentar", studio: t.name };
  }
  // Kreator yang tidak punya kursi di Studio Hours: kadang di rumah, kadang keluar.
  const h = hashString(handle);
  const roll = (Math.floor((now + h * 613) / SLOT_MS) * 17 + h) % 10;
  return roll < 4 ? { state: "santai", task: "baca-baca referensi" } : { state: "keluar" };
}
