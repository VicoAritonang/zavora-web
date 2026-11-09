import { RASA_DIMS, type Karya, type RasaDim, type RasaVector } from "./types";

/**
 * Spektrum Rasa (plan/12 §3.1).
 * Di produksi vektor dihitung oleh worker (SigLIP / CLAP / BGE-M3 → skor
 * deskriptor → z-score per modalitas). Di sini vektornya sudah tersimpan,
 * dan seluruh pencocokan, penjelasan, dan Mood Pad berjalan di klien.
 */

const LABEL: Record<RasaDim, string> = {
  melankolis: "melankolis",
  hangat: "palet hangat",
  tenang: "tenang",
  riuh: "riuh",
  nostalgia: "nostalgia",
  urban: "nuansa kota",
  organik: "organik",
  futuristik: "futuristik",
  lembut: "lembut",
  tegang: "tegang",
  sunyi: "sunyi",
  ceria: "ceria",
};

/** Label yang menyesuaikan modalitas, agar alasan terdengar alami. */
const MODAL_HINT: Partial<Record<RasaDim, { visual: string; audio: string; teks: string }>> = {
  tenang: { visual: "komposisi lapang", audio: "tempo lambat", teks: "ritme kalimat pelan" },
  hangat: { visual: "palet hangat", audio: "nada hangat", teks: "suasana hangat" },
  riuh: { visual: "detail padat", audio: "energi tinggi", teks: "dialog ramai" },
  sunyi: { visual: "ruang kosong", audio: "jeda panjang", teks: "hening" },
};

export function rasaLabel(d: RasaDim) {
  return LABEL[d];
}

const norms = new WeakMap<RasaVector, number>();

/** Norma per vektor cukup dihitung sekali: vektor tidak pernah berubah. */
function norm(v: RasaVector) {
  let n = norms.get(v);
  if (n === undefined) {
    let s = 0;
    for (const d of RASA_DIMS) s += v[d] * v[d];
    n = Math.sqrt(s) || 1;
    norms.set(v, n);
  }
  return n;
}

export function cosine(a: RasaVector, b: RasaVector) {
  let dot = 0;
  for (const d of RASA_DIMS) dot += a[d] * b[d];
  return dot / (norm(a) * norm(b));
}

function modality(k: Karya): "visual" | "audio" | "teks" {
  if (k.format === "gelombang") return "audio";
  if (k.format === "halaman") return "teks";
  return "visual";
}

/** Dimensi yang sama-sama kuat pada kedua karya → alasan yang bisa dijelaskan. */
export function sharedReasons(a: Karya, b: Karya, max = 3): string[] {
  const scored = RASA_DIMS.map((d) => ({ d, s: Math.min(a.rasa[d], b.rasa[d]) }))
    .filter((x) => x.s > 0.4)
    .sort((x, y) => y.s - x.s)
    .slice(0, max);
  return scored.map(({ d }) => {
    const hint = MODAL_HINT[d];
    if (!hint) return LABEL[d];
    const ma = modality(a);
    const mb = modality(b);
    return ma === mb ? hint[ma] : `${hint[ma]} ↔ ${hint[mb]}`;
  });
}

export interface Crossing {
  karya: Karya;
  score: number;
  reasons: string[];
}

/**
 * Titik Silang (plan/12 §3.2): karya dari disiplin lain dengan rasa sama.
 * Fallback ke craft yang sama hanya bila tidak ada pasangan lintas disiplin.
 */
export function titikSilang(source: Karya, pool: Karya[], limit = 4): Crossing[] {
  const top = pool
    .filter((k) => k.id !== source.id && k.owner !== source.owner && k.craft !== source.craft)
    .map((k) => ({ karya: k, score: cosine(source.rasa, k.rasa) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  // Alasan paling mahal, jadi hanya dihitung untuk yang benar-benar tampil.
  return top.map((c) => ({ ...c, reasons: sharedReasons(source, c.karya) }));
}

/** Proyeksi Mood Pad: x = dingin(−1) ↔ hangat(+1), y = tenang(−1) ↔ bergairah(+1). */
const moodPoints = new WeakMap<RasaVector, { x: number; y: number }>();

export function moodPoint(v: RasaVector): { x: number; y: number } {
  let p = moodPoints.get(v);
  if (!p) moodPoints.set(v, (p = computeMoodPoint(v)));
  return p;
}

function computeMoodPoint(v: RasaVector): { x: number; y: number } {
  const energy =
    v.riuh * 1 + v.tegang * 0.8 + v.ceria * 0.7 + v.urban * 0.3 - v.tenang * 0.9 - v.sunyi * 0.8 - v.lembut * 0.5;
  const warmth =
    v.hangat * 1 + v.organik * 0.6 + v.ceria * 0.4 + v.nostalgia * 0.3 - v.futuristik * 0.7 - v.urban * 0.4 - v.melankolis * 0.25 - v.sunyi * 0.2;
  return { x: clamp(warmth * 1.15, -1, 1), y: clamp(energy * 1.05, -1, 1) };
}

export function moodRank(pool: Karya[], x: number, y: number) {
  return pool
    .map((k) => {
      const p = moodPoint(k.rasa);
      return { k, d: (p.x - x) ** 2 + (p.y - y) ** 2 };
    })
    .sort((a, b) => a.d - b.d)
    .map((r) => r.k);
}

export function moodName(x: number, y: number) {
  const e = y > 0.33 ? "bergairah" : y < -0.33 ? "tenang" : "seimbang";
  const w = x > 0.33 ? "hangat" : x < -0.33 ? "dingin" : "netral";
  if (e === "seimbang" && w === "netral") return "seimbang";
  if (e === "seimbang") return w;
  if (w === "netral") return e;
  return `${e}–${w}`;
}

export function topDims(v: RasaVector, n = 3): RasaDim[] {
  return [...RASA_DIMS].sort((a, b) => v[b] - v[a]).slice(0, n);
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

/**
 * Rasa dari gambar yang diunggah, dihitung di perangkat (Piagam AI #6).
 * Pendekatan sinyal sederhana: suhu warna, saturasi, kecerahan, dan kontras.
 */
export function rasaFromPixels(data: Uint8ClampedArray): { rasa: RasaVector; palette: string[] } {
  let r = 0, g = 0, b = 0, n = 0, sat = 0, lum = 0, lum2 = 0;
  const buckets = new Map<string, { c: [number, number, number]; n: number }>();
  for (let i = 0; i < data.length; i += 16) {
    const R = data[i], G = data[i + 1], B = data[i + 2];
    r += R; g += G; b += B; n++;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    sat += mx === 0 ? 0 : (mx - mn) / mx;
    const l = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
    lum += l; lum2 += l * l;
    const key = `${R >> 5}-${G >> 5}-${B >> 5}`;
    const e = buckets.get(key);
    if (e) { e.c[0] += R; e.c[1] += G; e.c[2] += B; e.n++; } else buckets.set(key, { c: [R, G, B], n: 1 });
  }
  r /= n; g /= n; b /= n; sat /= n; lum /= n;
  const contrast = Math.sqrt(Math.max(0, lum2 / n - lum * lum));
  const warm = clamp((r - b) / 120, -1, 1);
  const v: RasaVector = {
    melankolis: clamp(0.5 - lum * 0.6 + (warm < 0 ? 0.2 : 0), 0, 1),
    hangat: clamp(0.45 + warm * 0.5, 0, 1),
    tenang: clamp(0.8 - contrast * 1.6 - sat * 0.3, 0, 1),
    riuh: clamp(contrast * 1.6 + sat * 0.4 - 0.2, 0, 1),
    nostalgia: clamp(0.35 + (sat < 0.35 ? 0.3 : 0) + warm * 0.1, 0, 1),
    urban: clamp(0.4 - (g - (r + b) / 2) / 160, 0, 1),
    organik: clamp(0.3 + (g - (r + b) / 2) / 90, 0, 1),
    futuristik: clamp(0.25 - warm * 0.3 + (b > 150 ? 0.2 : 0), 0, 1),
    lembut: clamp(0.7 - contrast * 1.2, 0, 1),
    tegang: clamp(contrast * 1.2 - lum * 0.2, 0, 1),
    sunyi: clamp(0.6 - sat * 0.5 - contrast * 0.6, 0, 1),
    ceria: clamp(lum * 0.7 + sat * 0.5 - 0.2, 0, 1),
  };
  const palette = [...buckets.values()]
    .sort((a, b2) => b2.n - a.n)
    .slice(0, 5)
    .map(({ c, n: m }) => `#${[c[0] / m, c[1] / m, c[2] / m].map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`);
  return { rasa: v, palette };
}
