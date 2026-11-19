import { creators, DEMO_HANDLE } from "@/lib/data/creators";
import type { Crew, Pelamar } from "@/lib/core/types";
import { hashString } from "@/lib/utils";

const PITCH = [
  "Proyek ini pas dengan yang sedang kulatih. Bisa mulai minggu ini.",
  "Aku suka temanya. Karya di kartu ini paling dekat dengan nuansa yang kamu cari.",
  "Belum pernah kerja di Crew, tapi aku rajin dan tepat waktu.",
  "Sudah dua kali rilis bareng tim. Siap bantu juga di luar peranku.",
  "Aku bisa kirim sketsa kasar dalam 48 jam untuk dilihat dulu.",
];
const KANAL = ["DM Zavora", "Email", "WhatsApp lewat Zavora", "Instagram"];
const JAM = ["2 jam/minggu", "3 jam/minggu", "5 jam/minggu", "1 akhir pekan"];

/** Jeda antar-kartu yang berdatangan ke Crew baru. */
export const ARRIVAL_MS = 7_000;

/**
 * Kartu yang datang ke Crew buatanmu. Showcase: kreator seed yang craft-nya
 * cocok dengan slot, maksimal dua per kursi, tiba satu per satu.
 */
export function incomingFor(crew: Crew): Pelamar[] {
  const out: Pelamar[] = [];
  const used = new Set<string>();
  for (const r of crew.roles) {
    if (r.filledBy) continue;
    const fit = creators.filter((c) => c.handle !== DEMO_HANDLE && !used.has(c.handle) && c.crafts.some((x) => r.crafts.includes(x)));
    const h = hashString(crew.slug + r.id);
    for (let i = 0; i < Math.min(2, fit.length); i++) {
      const c = fit[(h + i * 5) % fit.length];
      if (used.has(c.handle)) continue;
      used.add(c.handle);
      out.push({ handle: c.handle, role: r.id, pitch: PITCH[(h + i) % PITCH.length], kanal: KANAL[(h >>> i) % KANAL.length], jam: JAM[(h >>> (i + 2)) % JAM.length], when: "baru saja" });
    }
  }
  // selang-seling antar-kursi supaya kartu pertama tidak semuanya untuk satu peran
  return out.sort((a, b) => (hashString(a.handle) % 7) - (hashString(b.handle) % 7));
}
