import { bar, circle, ngon, star, type Pt } from "@/components/poligon/geometry";
import type { Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { bubble, pennant, person } from "@/components/poligon/shapes";

/**
 * Penjelas Ruang (5 adegan): obrolan raksasa → dipecah jadi Ruang kecil
 * → bendera & host → pendatang dibalas dalam 24 jam → planet di Galaksi.
 */

const TONES: Tone[] = ["a", "c", "d", "e"];
const CLUSTERS: [number, number][] = [[86, 66], [234, 66], [86, 148], [234, 148]];

/** 12 anggota; posisinya ditentukan per adegan. */
const members = (at: (i: number) => Pt, tone: (i: number) => Tone, r = 6.5): Shape[] =>
  Array.from({ length: 12 }, (_, i) => {
    const [x, y] = at(i);
    return { id: `anggota-${i}`, poly: person(i, x, y, r), tone: tone(i), float: 0.6 };
  });

const ellipse = (cx: number, cy: number, rx: number, ry: number, tilt = -0.18): Pt[] =>
  Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)] as const;
  });

const flag = (x: number, y: number): Shape[] => [
  { id: "tiang", poly: bar(x, y, x, y + 40, 2.4), tone: "ink" },
  { id: "bendera", poly: pennant(x + 1, y, 30, 20), tone: "a" },
];

const ring = (i: number, cx: number, cy: number, r: number, n = 12): Pt => {
  const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
};

export const ruangScript: Script = {
  id: "ruang",
  title: "Kenapa Ruang kecil",
  scenes: [
    {
      caption: "Di satu obrolan raksasa, suara pendatang baru mudah tenggelam.",
      shapes: [
        { id: "wadah-0", poly: circle(160, 104, 78), tone: "soft", z: -1 },
        ...members((i) => {
          const r = 22 + (i % 3) * 18;
          return ring(i, 160 + Math.sin(i * 2.3) * 6, 104, r, 12);
        }, () => "muted"),
      ],
    },
    {
      caption: "Zavora membaginya menjadi Ruang kecil: per craft, per kota, per minat.",
      shapes: [
        ...CLUSTERS.map(([x, y], k) => ({ id: `wadah-${k}`, poly: circle(x, y, 34), tone: "soft" as Tone, z: -1 })),
        ...members((i) => {
          const [cx, cy] = CLUSTERS[i % 4];
          return ring(Math.floor(i / 4), cx, cy, 16, 3);
        }, (i) => TONES[i % 4]),
      ],
    },
    {
      caption: "Setiap Ruang punya bendera, salam pembuka, dan host yang menyapa setiap pendatang.",
      shapes: [
        { id: "wadah-0", poly: circle(120, 112, 62), tone: "soft", z: -1 },
        ...CLUSTERS.slice(1).map((_, k) => ({ id: `wadah-${k + 1}`, poly: circle(262, 44 + k * 56, 20), tone: "line" as Tone, z: -1 })),
        ...members((i) => (i % 4 === 0 ? ring(i / 4, 120, 120, 34, 3) : ring(Math.floor(i / 4), 262, 44 + ((i % 4) - 1) * 56, 9, 3)), (i) => (i % 4 === 0 ? "a" : "muted"), 6),
        ...flag(96, 34),
        { id: "host", poly: star(5, 120, 112, 12, 5.5), tone: "e", float: 1 },
      ],
    },
    {
      caption: "Kamu masuk dan mengunggah karya pertama. Di setiap Ruang, karya pertama dijamin dibalas manusia dalam 24 jam.",
      shapes: [
        { id: "wadah-0", poly: circle(120, 112, 62), tone: "soft", z: -1 },
        ...members((i) => (i % 4 === 0 ? ring(i / 4, 120, 120, 34, 3) : ring(Math.floor(i / 4), 262, 44 + ((i % 4) - 1) * 56, 9, 3)), (i) => (i % 4 === 0 ? "a" : "muted"), 6),
        ...flag(96, 34),
        { id: "host", poly: star(5, 120, 112, 12, 5.5), tone: "e", float: 1 },
        ...CLUSTERS.slice(1).map((_, k) => ({ id: `wadah-${k + 1}`, poly: circle(262, 44 + k * 56, 20), tone: "line" as Tone, z: -1 })),
        { id: "kamu", poly: ngon(6, 164, 152, 10), tone: "c", float: 0.8 },
        { id: "balasan", poly: bubble(130, 120, 36, 16), tone: "b" },
      ],
      labels: [{ id: "24", x: 170, y: 128, text: "dibalas < 24 jam", size: 7.5, tone: "ink", anchor: "start" }],
    },
    {
      caption: "Ruang yang hidup bisa mendirikan planet di Galaksi, membawa karya pilihan anggotanya sebagai bulan.",
      shapes: [
        { id: "cincin", poly: ellipse(160, 112, 92, 18), tone: "b", opacity: 0.75, z: -2 },
        { id: "wadah-0", poly: circle(160, 112, 50), tone: "a", z: -1 },
        ...flag(156, 26),
        ...[0, 1, 2, 3, 4].map((k) => {
          const [x, y] = ring(k, 160, 112, 76, 5);
          return { id: `bulan-${k}`, poly: circle(x, y + 0, 6 + (k % 2) * 2), tone: TONES[k % 4], float: 1.2 } as Shape;
        }),
      ],
    },
  ],
};
