import { circle, rect, star, type Pt } from "@/components/poligon/geometry";
import type { Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { bubble, person } from "@/components/poligon/shapes";

/**
 * Penjelas Belajar (5 adegan): minta belajar → "aku juga mau" menumpuk →
 * mentor membuka sesi → kritik terstruktur → Signal per craft.
 */

const ME: Pt = [70, 120];
const fans = (n: number, at: (i: number) => Pt): Shape[] =>
  Array.from({ length: 10 }, (_, i) => {
    const [x, y] = at(i);
    return { id: `mau-${i}`, poly: person(i + 1, x, y, 7), tone: (["b", "c", "d", "e"] as Tone[])[i % 4], opacity: i < n ? 1 : 0, float: 0.6 };
  });
const stack = (i: number): Pt => [168 + (i % 2) * 18, 168 - Math.floor(i / 2) * 18];
/** 11 posisi di busur bawah mentor; posisi 5 (tengah) milik "kamu". */
const around = (i: number): Pt => {
  const a = Math.PI * 0.12 + (i / 10) * Math.PI * 0.76;
  return [160 + Math.cos(a) * 92, 70 + Math.sin(a) * 92];
};

const blocks = (heights?: number[]): Shape[] =>
  (["d", "e", "a"] as Tone[]).map((t, i) => {
    if (heights) return { id: `kritik-${i}`, poly: rect(118 + i * 34, 176 - heights[i], 24, heights[i], 3), tone: t };
    return { id: `kritik-${i}`, poly: rect(96, 52 + i * 34, 128, 26, 5), tone: t };
  });

export const belajarScript: Script = {
  id: "belajar",
  title: "Belajar dua arah",
  scenes: [
    {
      caption: "Minta belajar secara publik: tulis satu hal yang ingin kamu kuasai.",
      shapes: [{ id: "kamu", poly: person(0, ...ME, 11), tone: "a", float: 0.8 }, { id: "minta", poly: bubble(88, 62, 120, 36), tone: "soft" }, ...fans(0, stack)],
      labels: [{ id: "q", x: 148, y: 80, text: "Cara mewarnai kulit?", size: 8.5 }],
    },
    {
      caption: "Kreator lain menandai “aku juga mau”. Permintaan yang sama menumpuk, bukan tenggelam.",
      shapes: [{ id: "kamu", poly: person(0, ...ME, 11), tone: "a", float: 0.8 }, { id: "minta", poly: bubble(88, 62, 120, 36), tone: "soft" }, ...fans(10, stack)],
      labels: [{ id: "q", x: 148, y: 80, text: "Cara mewarnai kulit?", size: 8.5 }, { id: "n", x: 220, y: 130, text: "+28 juga mau", size: 8, tone: "muted", anchor: "start" }],
    },
    {
      caption: "Saat cukup banyak yang menunggu, seorang mentor membuka sesi untuk semuanya sekaligus.",
      shapes: [
        { id: "kamu", poly: person(0, ...around(5), 9), tone: "a", float: 0.8 },
        { id: "minta", poly: circle(160, 70, 26), tone: "soft", z: -1 },
        { id: "mentor", poly: star(5, 160, 70, 16, 7), tone: "e", float: 1 },
        ...fans(10, (i) => around(i < 5 ? i : i + 1)),
      ],
      labels: [{ id: "sesi", x: 160, y: 108, text: "sesi Sabtu", size: 8, tone: "muted" }],
    },
    {
      caption: "Setiap kritik punya tiga bagian: yang berhasil, yang bisa lebih baik, dan satu saran.",
      shapes: [...blocks(), { id: "kamu", poly: person(0, 60, 91, 11), tone: "a", float: 0.8 }],
      labels: [
        { id: "b1", x: 160, y: 65, text: "Berhasil", size: 8.5, tone: "bg" },
        { id: "b2", x: 160, y: 99, text: "Bisa lebih baik", size: 8.5, tone: "ink" },
        { id: "b3", x: 160, y: 133, text: "Satu saran", size: 8.5, tone: "bg" },
      ],
    },
    {
      caption: "Penerima menandai kritik yang Berguna, dan pemberinya mendapat Signal untuk craft itu.",
      shapes: [...blocks([46, 78, 112]), { id: "kamu", poly: star(5, 246, 56, 14, 6.5), tone: "e", float: 1.2 }],
      labels: [{ id: "sig", x: 246, y: 82, text: "Signal +1", size: 8, tone: "muted" }],
    },
  ],
};
