import { place, type Rect } from "./grid";
import { JENIS, type Blok } from "./types";

/**
 * Dokumen lama → bentuk sekarang, tanpa migrasi database: dijalankan setiap
 * kali dokumen dibaca (server lewat parseDoc, perangkat lewat bacaLokal).
 *
 * Blok "sidik" (Sidik Rasa) sudah dihapus. Tempat dan gayanya diteruskan ke
 * Kartu Kreator; bila papannya sudah punya kartu, blok lama itu dibuang.
 */
export function naikkan(input: unknown): unknown {
  const doc = input as { blok?: { jenis?: string; id?: string }[] } | null;
  if (!doc || !Array.isArray(doc.blok) || !doc.blok.some((b) => b?.jenis === "sidik")) return input;
  let punya = doc.blok.some((b) => b?.jenis === "kartunama");
  const ganti: { id: string; rect: Rect }[] = [];
  const blok = doc.blok.flatMap((b) => {
    if (b?.jenis !== "sidik") return [b];
    if (punya) return [];
    punya = true;
    const lama = b as unknown as Blok;
    const [w, h] = JENIS.kartunama.min;
    const rect = { x: Math.min(lama.x, 12 - Math.max(w, lama.w)), y: lama.y, w: Math.max(w, lama.w), h: Math.max(h, lama.h) };
    ganti.push({ id: lama.id, rect });
    return [{ ...lama, ...rect, jenis: "kartunama", isi: { peran: "", keahlian: [], catatan: "", bahan: "holo" } }];
  });
  // kartu bisa sedikit lebih tinggi dari blok lama: yang tertabrak didorong ke bawah
  const jadi = ganti.reduce((acc, g) => place(acc, g.id, g.rect), blok as Blok[]);
  return { ...doc, blok: jadi };
}
