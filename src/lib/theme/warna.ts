/**
 * Hitung warna di OKLCH: terang (l), jenuh (c), dan rona (h) bisa diubah
 * sendiri-sendiri tanpa warnanya terlihat berubah jenis. Dipakai untuk
 * menurunkan palet terang dan gelap dari satu nuansa Trend.
 */

export type Lch = { l: number; c: number; h: number };

const keLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const keGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

export function hexKeLch(hex: string): Lch {
  const [r, g, b] = rgb(hex).map(keLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: L, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

function lchKeLinear({ l, c, h }: Lch): number[] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
}

/** Jenuhnya diturunkan sampai muat di sRGB, jadi ronanya tidak bergeser karena terpotong. */
export function lchKeHex(x: Lch): string {
  let c = x.c;
  let v = lchKeLinear(x);
  while (c > 0 && v.some((n) => n < -0.0005 || n > 1.0005)) {
    c = Math.max(0, c - 0.004);
    v = lchKeLinear({ ...x, c });
  }
  return `#${v.map((n) => Math.round(Math.min(1, Math.max(0, keGamma(Math.min(1, Math.max(0, n))))) * 255).toString(16).padStart(2, "0")).join("")}`;
}

export function campur(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return `#${x.map((v, i) => Math.round((v + (y[i] - v) * t) * 255).toString(16).padStart(2, "0")).join("")}`;
}

export function luminans(hex: string): number {
  const [r, g, b] = rgb(hex).map(keLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rasio kontras WCAG 1..21. */
export function kontras(a: string, b: string): number {
  const x = luminans(a);
  const y = luminans(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Gelapkan (atau terangkan) sampai kontras dengan `dasar` mencapai `min`. */
export function sampaiKontras(warna: Lch, dasar: string, min: number, arah: -1 | 1): string {
  let w = { ...warna };
  let hex = lchKeHex(w);
  while (kontras(hex, dasar) < min && w.l > 0.02 && w.l < 0.98) {
    w = { ...w, l: w.l + arah * 0.01 };
    hex = lchKeHex(w);
  }
  return hex;
}
