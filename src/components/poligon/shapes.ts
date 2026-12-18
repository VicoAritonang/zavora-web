import { circle, ngon, rect, star, type Pt } from "./geometry";

/**
 * Bentuk gabungan untuk naskah penjelas. Masing-masing tetap satu poligon
 * tertutup, jadi bisa berubah wujud ke bentuk lain.
 */

/** Tetes air: setengah lingkaran bawah + ujung lancip di atas. */
export function drop(cx: number, cy: number, r: number): Pt[] {
  const arc = Array.from({ length: 19 }, (_, i) => {
    const a = (i / 18) * Math.PI;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  });
  return [[cx, cy - r * 1.9], [cx + r * 0.62, cy - r * 0.78], ...arc.reverse().map(([x, y]) => [cx * 2 - x, y] as const), [cx - r * 0.62, cy - r * 0.78]];
}

/** Batu permata: meja datar di atas, runcing di bawah. */
export function gem(cx: number, cy: number, w: number, h: number): Pt[] {
  return [
    [cx - w * 0.3, cy - h * 0.5],
    [cx + w * 0.3, cy - h * 0.5],
    [cx + w * 0.5, cy - h * 0.18],
    [cx, cy + h * 0.5],
    [cx - w * 0.5, cy - h * 0.18],
  ];
}

/** Piala: mangkuk, tangkai, alas dalam satu garis luar. */
export function cup(cx: number, cy: number, s: number): Pt[] {
  const u = s / 10;
  return [
    [cx - 5 * u, cy - 6 * u],
    [cx + 5 * u, cy - 6 * u],
    [cx + 4.4 * u, cy - 1.5 * u],
    [cx + 2.6 * u, cy + 0.8 * u],
    [cx + 0.9 * u, cy + 1.6 * u],
    [cx + 0.9 * u, cy + 4 * u],
    [cx + 3.2 * u, cy + 4.6 * u],
    [cx + 3.2 * u, cy + 6 * u],
    [cx - 3.2 * u, cy + 6 * u],
    [cx - 3.2 * u, cy + 4.6 * u],
    [cx - 0.9 * u, cy + 4 * u],
    [cx - 0.9 * u, cy + 1.6 * u],
    [cx - 2.6 * u, cy + 0.8 * u],
    [cx - 4.4 * u, cy - 1.5 * u],
  ];
}

/** Panji berekor walet, ditambatkan di kiri. */
export function pennant(x: number, y: number, w: number, h: number): Pt[] {
  return [[x, y], [x + w, y + h * 0.12], [x + w * 0.78, y + h * 0.5], [x + w, y + h * 0.88], [x, y + h]];
}

/** Balon bicara: persegi membulat dengan ekor di kiri bawah. */
export function bubble(x: number, y: number, w: number, h: number): Pt[] {
  const body = rect(x, y, w, h, Math.min(6, h / 2));
  // rect() memberi 3 titik per sudut: kanan-atas, kanan-bawah, kiri-bawah, kiri-atas.
  // Ekor disisipkan di tepi bawah, di antara sudut kanan-bawah dan kiri-bawah.
  const tail: Pt[] = [[x + w * 0.34, y + h], [x + w * 0.16, y + h + h * 0.45], [x + w * 0.2, y + h]];
  return [...body.slice(0, 6), ...tail, ...body.slice(6)];
}

/** Amplop tertutup: badan + lipatan atas yang menunjuk ke bawah. */
export function envelope(x: number, y: number, w: number, h: number): Pt[] {
  return [[x, y], [x + w / 2, y + h * 0.55], [x + w, y], [x + w, y + h], [x, y + h]];
}

/** Anggota/kreator dalam penjelas: tiap orang bentuk berbeda (beragam craft). */
export function person(kind: number, cx: number, cy: number, r: number): Pt[] {
  switch (kind % 6) {
    case 0:
      return ngon(6, cx, cy, r);
    case 1:
      return ngon(3, cx, cy + r * 0.15, r * 1.15);
    case 2:
      return ngon(4, cx, cy, r * 1.08, -Math.PI / 4);
    case 3:
      return ngon(5, cx, cy, r);
    case 4:
      return circle(cx, cy, r * 0.92);
    default:
      return star(5, cx, cy, r * 1.15, r * 0.55);
  }
}
