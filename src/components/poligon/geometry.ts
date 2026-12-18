/**
 * Geometri Poligon: semua bentuk penjelas ditulis sebagai poligon, lalu
 * di-resample ke jumlah titik yang sama (N) supaya bentuk apa pun bisa
 * berubah wujud menjadi bentuk lain (segitiga → batang → piala) tanpa
 * pustaka morphing. Modul ini murni (tanpa DOM), jadi bisa dites dan
 * dipakai di server.
 *
 * Koordinat mengikuti SVG: x ke kanan, y ke bawah.
 */

export type Pt = readonly [number, number];
export type Poly = readonly Pt[];

/** Titik per bentuk setelah resample. 48 cukup halus untuk lingkaran kecil dan murah untuk 30 bentuk sekaligus. */
export const N = 48;

const TAU = Math.PI * 2;

/** Segi-n beraturan. rot = sudut titik pertama (bawaan: menunjuk ke atas). */
export function ngon(sides: number, cx: number, cy: number, r: number, rot = -Math.PI / 2): Pt[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = rot + (i / sides) * TAU;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  });
}

/** Lingkaran = segi-N; resample tidak akan menambah sudut. */
export const circle = (cx: number, cy: number, r: number) => ngon(N, cx, cy, r);

export function star(points: number, cx: number, cy: number, outer: number, inner: number, rot = -Math.PI / 2): Pt[] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = rot + (i / (points * 2)) * TAU;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  });
}

/** Persegi panjang; `r` membulatkan sudut dengan 3 titik per sudut. */
export function rect(x: number, y: number, w: number, h: number, r = 0): Pt[] {
  if (r <= 0) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const rr = Math.min(r, w / 2, h / 2);
  const corner = (cx: number, cy: number, a0: number): Pt[] =>
    [0, 0.5, 1].map((t) => {
      const a = a0 + t * (Math.PI / 2);
      return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as const;
    });
  return [
    ...corner(x + w - rr, y + rr, -Math.PI / 2),
    ...corner(x + w - rr, y + h - rr, 0),
    ...corner(x + rr, y + h - rr, Math.PI / 2),
    ...corner(x + rr, y + rr, Math.PI),
  ];
}

/** Irisan pai dari sudut a0 ke a1 (radian, 0 = kanan, searah jarum jam). */
export function wedge(cx: number, cy: number, r: number, a0: number, a1: number): Pt[] {
  const span = Math.max(0.0001, a1 - a0);
  const steps = Math.max(2, Math.ceil((span / TAU) * 40));
  const arc = Array.from({ length: steps + 1 }, (_, i) => {
    const a = a0 + (i / steps) * span;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  });
  return [[cx, cy], ...arc];
}

/** Poligon radar: satu titik per nilai (0..1), dari atas searah jarum jam. */
export function radar(values: readonly number[], cx: number, cy: number, r: number, floor = 0.14): Pt[] {
  return values.map((v, i) => {
    const a = -Math.PI / 2 + (i / values.length) * TAU;
    const k = floor + (1 - floor) * Math.max(0, Math.min(1, v));
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k] as const;
  });
}

/** Garis tebal sebagai poligon (untuk panah, tali, jejak). */
export function bar(x1: number, y1: number, x2: number, y2: number, w: number): Pt[] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (w / 2);
  const ny = (dx / len) * (w / 2);
  return [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]];
}

export const move = (p: Poly, dx: number, dy: number): Pt[] => p.map(([x, y]) => [x + dx, y + dy] as const);

export function scaleAround(p: Poly, cx: number, cy: number, k: number): Pt[] {
  return p.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as const);
}

export function rotateAround(p: Poly, cx: number, cy: number, a: number): Pt[] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return p.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c] as const);
}

export function centroid(p: Poly): Pt {
  let x = 0;
  let y = 0;
  for (const q of p) {
    x += q[0];
    y += q[1];
  }
  return [x / p.length, y / p.length];
}

/** Luas bertanda (shoelace). Positif = searah jarum jam di layar (y ke bawah). */
export function signedArea(p: Poly) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

/**
 * Bagi keliling poligon menjadi n titik berjarak sama. Titik pertama
 * dipilih yang paling dekat dengan arah "atas" dari pusatnya dan arah
 * putaran disamakan, jadi dua bentuk berbeda berubah wujud tanpa terpilin.
 */
export function resample(poly: Poly, n = N): Pt[] {
  if (poly.length === 0) return Array.from({ length: n }, () => [0, 0] as const);
  let pts = poly.slice();
  if (signedArea(pts) < 0) pts.reverse();
  const [cx, cy] = centroid(pts);
  let start = 0;
  let best = Infinity;
  pts.forEach(([x, y], i) => {
    const d = Math.abs(Math.atan2(x - cx, -(y - cy)));
    if (d < best - 1e-9) {
      best = d;
      start = i;
    }
  });
  pts = [...pts.slice(start), ...pts.slice(0, start)];

  const seg: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    seg.push(l);
    total += l;
  }
  if (total === 0) return Array.from({ length: n }, () => pts[0]);

  const out: Pt[] = [];
  let i = 0;
  let acc = 0;
  for (let k = 0; k < n; k++) {
    const target = (k / n) * total;
    while (i < seg.length - 1 && acc + seg[i] < target) {
      acc += seg[i];
      i++;
    }
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const t = seg[i] ? (target - acc) / seg[i] : 0;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

export function lerpPoly(a: Poly, b: Poly, t: number): Pt[] {
  return a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t] as const);
}

/** Atribut `d` SVG; satu desimal sudah tajam di viewBox kecil dan memangkas panjang string. */
export function pathOf(p: Poly, dx = 0, dy = 0) {
  if (!p.length) return "";
  let d = "";
  for (let i = 0; i < p.length; i++) d += `${i ? "L" : "M"}${(p[i][0] + dx).toFixed(1)} ${(p[i][1] + dy).toFixed(1)}`;
  return d + "Z";
}

export const ease = {
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t: number) => 1 - (1 - t) ** 3,
  /** sedikit melewati target lalu kembali: bentuk terasa "mendarat" */
  back: (t: number) => {
    const c = 1.5;
    return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
  },
};

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
