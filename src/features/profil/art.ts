import { radar, type Pt } from "@/components/poligon/geometry";
import { RASA_DIMS, type RasaDim } from "@/lib/core/types";
import type { Karya } from "@/lib/core/types";
import { hashString, rng } from "@/lib/utils";

/**
 * Seni profil yang sama untuk SVG (halaman) dan canvas (kartu Story):
 *  - Sidik Rasa: poligon 12 sisi dari rata-rata Spektrum Rasa karya;
 *  - medan faset: latar low-poly dari hue kreator.
 * Murni dan deterministik, jadi server, klien, dan gambar unduhan sama persis.
 */

export interface Rasa12 {
  values: number[];
  top: RasaDim[];
}

/** Rata-rata rasa karya, dinormalisasi ke nilai tertinggi supaya bentuknya tegas. Tanpa karya: bentuk dari handle. */
export function rasaOf(handle: string, works: Pick<Karya, "rasa">[]): Rasa12 {
  let raw: number[];
  if (works.length) raw = RASA_DIMS.map((d) => works.reduce((s, k) => s + k.rasa[d], 0) / works.length);
  else {
    const r = rng(hashString(handle));
    raw = RASA_DIMS.map(() => 0.25 + r() * 0.75);
  }
  const max = Math.max(...raw, 0.0001);
  // dasar 0.32: bentuk tetap khas tanpa menjadi bintang tajam yang sulit dibaca
  const values = raw.map((v) => 0.32 + 0.68 * (v / max) ** 1.15);
  const top = RASA_DIMS.map((d, i) => [d, values[i]] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([d]) => d);
  return { values, top };
}

/** Tiga lapis poligon: rasa penuh, gema yang diputar sedikit, dan inti. */
export function signatureLayers(v: number[], cx: number, cy: number, r: number): Pt[][] {
  // gema: nilai dirata-rata dengan tetangganya, jadi lapis dalam lebih lembut dari lapis luar
  const echo = v.map((x, i) => (v[(i + v.length - 1) % v.length] + x * 2 + v[(i + 1) % v.length]) / 4);
  return [radar(v, cx, cy, r, 0), radar(echo, cx, cy, r * 0.68, 0), radar(echo.map((x) => x * x), cx, cy, r * 0.42, 0)];
}

export interface Facet {
  pts: [Pt, Pt, Pt];
  /** 0..1, untuk warna terang-gelap */
  shade: number;
}

/** Kisi titik yang digoyang lalu dibelah dua per sel: latar low-poly klasik. */
export function facetField(seed: number, w: number, h: number, cols = 8, rows = 6): Facet[] {
  const r = rng(seed);
  const pts: Pt[][] = [];
  for (let y = 0; y <= rows; y++) {
    const row: Pt[] = [];
    for (let x = 0; x <= cols; x++) {
      const edgeX = x === 0 || x === cols;
      const edgeY = y === 0 || y === rows;
      row.push([(x + (edgeX ? 0 : (r() - 0.5) * 0.7)) * (w / cols), (y + (edgeY ? 0 : (r() - 0.5) * 0.7)) * (h / rows)]);
    }
    pts.push(row);
  }
  const out: Facet[] = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const a = pts[y][x];
      const b = pts[y][x + 1];
      const c = pts[y + 1][x + 1];
      const d = pts[y + 1][x];
      // arah belahan diacak supaya tidak terlihat seperti kisi
      const flip = r() > 0.5;
      const t1: [Pt, Pt, Pt] = flip ? [a, b, c] : [a, b, d];
      const t2: [Pt, Pt, Pt] = flip ? [a, c, d] : [b, c, d];
      // cahaya dari kanan atas, ditambah sedikit derau
      const base = 1 - (y / rows) * 0.55 + (x / cols) * 0.25;
      out.push({ pts: t1, shade: Math.max(0, Math.min(1, base * 0.75 + r() * 0.25)) }, { pts: t2, shade: Math.max(0, Math.min(1, base * 0.7 + r() * 0.22)) });
    }
  return out;
}

/** Warna faset: rentang hue kreator, terang di kanan atas. dark = latar malam. */
export const facetFill = (hue: number, shade: number, dark: boolean) =>
  dark ? `hsl(${(hue + shade * 24) % 360} ${38 + shade * 20}% ${8 + shade * 16}%)` : `hsl(${(hue + shade * 22) % 360} ${62 + shade * 18}% ${84 + shade * 10}%)`;

export const layerFill = (hue: number, i: number, dark: boolean) =>
  [
    dark ? `hsl(${hue} 78% 62%)` : `hsl(${hue} 70% 52%)`,
    dark ? `hsl(${(hue + 28) % 360} 88% 74%)` : `hsl(${(hue + 28) % 360} 85% 68%)`,
    dark ? `hsl(${(hue + 56) % 360} 95% 88%)` : `hsl(${(hue + 56) % 360} 95% 90%)`,
  ][i];
