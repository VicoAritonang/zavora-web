import { COLS, MAX_ROWS } from "./types";

/**
 * Aritmetika kisi 12 kolom. Penempatan bebas seperti menata base: celah
 * kosong boleh dibiarkan (ruang kosong juga desain), tetapi dua blok tidak
 * boleh bertumpuk. Blok yang tertabrak didorong ke bawah, bukan ditukar.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Placed = Rect & { id: string };

export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Paksa ke dalam kisi: lebar 1..12, x tidak keluar kanan, y tidak negatif. */
export function clampRect(r: Rect, min: readonly [number, number] = [1, 1]): Rect {
  const w = Math.max(min[0], Math.min(COLS, Math.round(r.w)));
  const h = Math.max(min[1], Math.min(MAX_ROWS, Math.round(r.h)));
  const x = Math.max(0, Math.min(COLS - w, Math.round(r.x)));
  const y = Math.max(0, Math.min(MAX_ROWS - h, Math.round(r.y)));
  return { x, y, w, h };
}

/**
 * Tempatkan satu blok di posisi barunya, lalu dorong blok lain yang
 * bertabrakan ke bawah (berantai, urut dari atas). Blok yang tidak
 * tersentuh tetap di tempatnya.
 */
export function place<T extends Placed>(items: T[], id: string, target: Rect): T[] {
  const moved = items.find((b) => b.id === id);
  if (!moved) return items;
  const fixed: Placed[] = [{ ...moved, ...target }];
  const rest = items.filter((b) => b.id !== id).sort((a, b) => a.y - b.y || a.x - b.x);
  const out = new Map<string, Rect>([[id, target]]);
  for (const b of rest) {
    let r: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };
    let guard = 0;
    while (fixed.some((f) => overlaps(f, r)) && guard++ < MAX_ROWS) {
      const blocker = fixed.filter((f) => overlaps(f, r)).reduce((m, f) => Math.max(m, f.y + f.h), 0);
      r = { ...r, y: blocker };
    }
    fixed.push({ ...r, id: b.id });
    out.set(b.id, r);
  }
  return items.map((b) => ({ ...b, ...out.get(b.id)! }));
}

/** Tempat kosong paling atas (lalu paling kiri) yang muat w × h. */
export function firstFree(items: Rect[], w: number, h: number): Rect {
  const ww = Math.min(COLS, w);
  for (let y = 0; y < MAX_ROWS; y++)
    for (let x = 0; x + ww <= COLS; x++) {
      const r = { x, y, w: ww, h };
      if (!items.some((b) => overlaps(b, r))) return r;
    }
  return { x: 0, y: bottom(items), w: ww, h };
}

export const bottom = (items: Rect[]) => items.reduce((m, b) => Math.max(m, b.y + b.h), 0);

/** Urutan baca untuk layar sempit: baris dulu, lalu kolom. */
export const readingOrder = <T extends Rect>(items: T[]) => [...items].sort((a, b) => a.y - b.y || a.x - b.x);

/** Benarkan sekumpulan blok sembarang (mis. dari dokumen lama): jepit ke kisi, lalu urai tabrakan. */
export function normalize<T extends Placed>(items: T[], minOf: (b: T) => readonly [number, number] = () => [1, 1]): T[] {
  let out = items.map((b) => ({ ...b, ...clampRect(b, minOf(b)) }));
  for (const b of readingOrder(out)) out = place(out, b.id, out.find((x) => x.id === b.id)!);
  return out;
}

/**
 * Setelah beberapa blok disembunyikan, baris yang tadinya hanya diisi blok itu
 * dihapus supaya papan tidak berlubang. Celah yang sengaja dibuat tetap ada.
 */
export function tutupCelah<T extends Placed>(semua: T[], sisa: T[]): T[] {
  if (semua.length === sisa.length) return sisa;
  const isi = (list: T[], y: number) => list.some((b) => b.y <= y && y < b.y + b.h);
  const hilang: number[] = [];
  for (let y = 0; y < bottom(semua); y++) if (isi(semua, y) && !isi(sisa, y)) hilang.push(y);
  return sisa.map((b) => ({ ...b, y: b.y - hilang.filter((y) => y < b.y).length }));
}
