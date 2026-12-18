import { circle, ngon, star, type Pt } from "@/components/poligon/geometry";
import type { Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { person } from "@/components/poligon/shapes";

/**
 * Penjelas Galaksi (4 adegan): tema → Ruang mendirikan planet → karya
 * pilihan menjadi bulan → anggota yang memilih tampil menjadi asteroid.
 */

const C: Pt = [160, 102];
const orbit = (i: number, n: number, r: number, cx = C[0], cy = C[1], ry = r * 0.42): Pt => {
  const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * ry];
};
const stars = (): Shape[] =>
  [[30, 30], [290, 40], [54, 168], [276, 160], [120, 22], [214, 182], [20, 100], [300, 104]].map(([x, y], i) => ({ id: `bintang-${i}`, poly: star(4, x, y, 3.5, 1.4), tone: "muted" as Tone, z: -2 }));
const theme: Shape = { id: "tema", poly: circle(C[0], C[1], 86), tone: "soft", z: -1 };
const PLANETS: [number, number, number, Tone][] = [[160, 102, 24, "a"], [82, 78, 13, "c"], [236, 126, 15, "d"]];
const planets = (big = false): Shape[] =>
  PLANETS.map(([x, y, r, t], i) => ({ id: `planet-${i}`, poly: circle(x, y, big && i === 0 ? 34 : r), tone: t, float: 0.8 }));

export const galaksiScript: Script = {
  id: "galaksi",
  title: "Galaksi, planet, bulan, asteroid",
  scenes: [
    {
      caption: "Setiap galaksi adalah satu tema yang dikurasi tim kreatif, misalnya Solarpunk atau Kamar Hangat.",
      shapes: [...stars(), theme, { id: "planet-0", poly: ngon(6, C[0], C[1], 10), tone: "e", float: 1 }],
      labels: [{ id: "t", x: C[0], y: C[1] + 30, text: "Solarpunk", size: 9, tone: "muted" }],
    },
    {
      caption: "Ruang yang cocok dengan temanya mendirikan planet di sana, dengan warna dan cincinnya sendiri.",
      shapes: [...stars(), theme, ...planets()],
    },
    {
      caption: "Karya pilihan Ruang itu mengorbit planetnya sebagai bulan.",
      shapes: [
        ...stars(),
        theme,
        ...planets(true),
        ...[0, 1, 2, 3, 4].map((k) => {
          const [x, y] = orbit(k, 5, 58);
          return { id: `bulan-${k}`, poly: circle(x, y, 6), tone: (["b", "e", "c", "d", "b"] as Tone[])[k], float: 1 } as Shape;
        }),
      ],
    },
    {
      caption: "Anggota yang memilih tampil menjadi asteroid, membawa empat karya terbarunya. Dekati planetnya untuk melihat mereka.",
      shapes: [
        ...stars(),
        theme,
        ...planets(true),
        ...[0, 1, 2, 3, 4].map((k) => {
          const [x, y] = orbit(k, 5, 58);
          return { id: `bulan-${k}`, poly: circle(x, y, 6), tone: (["b", "e", "c", "d", "b"] as Tone[])[k], float: 1 } as Shape;
        }),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
          const [x, y] = orbit(k + 0.5, 8, 92, C[0], C[1], 48);
          return { id: `asteroid-${k}`, poly: person(k, x, y, 5.5), tone: "muted" as Tone, float: 0.8 };
        }),
      ],
    },
  ],
};
