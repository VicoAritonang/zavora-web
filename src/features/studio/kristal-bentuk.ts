import { centroid, type Pt } from "@/components/poligon/geometry";
import { hashString, rng } from "@/lib/utils";

/**
 * Bagian murni Kristal Fokus (tanpa React): bentuk kristal dari benih dan
 * hitungan hari beruntun. Dipakai Kristal.tsx, jendela mengambang, dan tes.
 */

export const FACETS = 20;

interface Facet {
  pts: [Pt, Pt, Pt];
  light: number;
  order: number;
}

export interface Crystal {
  facets: Facet[];
  outline: Pt[];
}

/** Bentuk kristal dari benih: cincin luar 10 titik, cincin dalam 5 titik, satu pusat. */
export function buildCrystal(seed: number): Crystal {
  const r = rng(seed);
  const cx = 50;
  const cy = 54;
  const jitter = (k: number) => 1 + (r() - 0.5) * k;
  // siluet permata: lebih tinggi ke bawah (paviliun) daripada ke atas (mahkota)
  const outer: Pt[] = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2 + (r() - 0.5) * 0.16;
    const down = Math.sin(a) > 0;
    const rx = 38 * jitter(0.14);
    const ry = (down ? 56 : 36) * jitter(0.12);
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  const inner: Pt[] = Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + ((i + 0.5) / 5) * Math.PI * 2 + (r() - 0.5) * 0.3;
    return [cx + Math.cos(a) * 17 * jitter(0.3), cy - 4 + Math.sin(a) * 19 * jitter(0.3)];
  });
  const core: Pt = [cx + (r() - 0.5) * 6, cy - 8 + (r() - 0.5) * 6];

  const tris: [Pt, Pt, Pt][] = [];
  for (let i = 0; i < 5; i++) tris.push([core, inner[i], inner[(i + 1) % 5]]);
  for (let i = 0; i < 5; i++) {
    const a = inner[i];
    const b = inner[(i + 1) % 5];
    const o0 = outer[(2 * i + 1) % 10];
    const o1 = outer[(2 * i + 2) % 10];
    const o2 = outer[(2 * i + 3) % 10];
    tris.push([a, o0, o1], [a, o1, b], [b, o1, o2]);
  }

  // cahaya dari kiri atas
  const lx = -0.55;
  const ly = -0.83;
  const facets = tris.map((pts) => {
    const [x, y] = centroid(pts);
    const dx = x - cx;
    const dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const light = 0.5 + 0.42 * ((dx / len) * lx + (dy / len) * ly) * Math.min(1, len / 26) + (r() - 0.5) * 0.18;
    return { pts, light: Math.max(0, Math.min(1, light)), dist: len };
  });
  const byDist = [...facets].sort((a, b) => a.dist - b.dist);
  return {
    facets: facets.map((f) => ({ pts: f.pts, light: f.light, order: byDist.indexOf(f) })),
    outline: outer,
  };
}

export const crystalSeed = (day: string, n: number) => hashString(`${day}#${n}`);

export const dayKey = () => new Date().toISOString().slice(0, 10);

/** Hari-hari dengan minimal satu sesi tuntas (dicatat store.ts), untuk hitungan beruntun. */
export function streakFrom(days: string[], today = dayKey()) {
  const set = new Set(days);
  const d = new Date(`${today}T00:00:00Z`);
  // hari ini belum ada sesi: beruntun dihitung sampai kemarin
  if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

export function readDays(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem("zavora-studio-days") ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

