import { circle, rect, wedge, type Pt } from "@/components/poligon/geometry";
import type { Label, Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { gem, person } from "@/components/poligon/shapes";

/**
 * Penjelas Studio Hours (5 adegan): meja → fokus → tetangga → sesi bersama
 * → istirahat & kristal. Denah 2×3 meja di kiri, jam di kanan.
 */

const DESKS: [number, number][] = [
  [30, 66], [86, 66], [142, 66],
  [30, 136], [86, 136], [142, 136],
];
const seatOf = ([x, y]: [number, number]): [number, number] => [x + 22, y - 15];
const DIAL: [number, number, number] = [262, 96, 40];

const floor: Shape = { id: "lantai", poly: rect(14, 24, 196, 156, 12), tone: "soft", z: -2 };
/** Meja yang lampunya menyala ikut hangat (datar, tanpa pendar). */
const desks = (lit: number[] = []): Shape[] =>
  DESKS.map(([x, y], i) => ({ id: `meja-${i}`, poly: rect(x, y, 44, 12, 3), tone: lit.includes(i) ? "e" : "line", opacity: lit.includes(i) ? 0.38 : 1 }));
const dial: Shape = { id: "jam", poly: circle(DIAL[0], DIAL[1], DIAL[2]), tone: "line" };
const hole: Shape = { id: "lubang", poly: circle(DIAL[0], DIAL[1], DIAL[2] - 9), tone: "bg", z: 1 };

const arc = (p: number, tone: Tone = "a"): Shape => ({
  id: "busur",
  poly: wedge(DIAL[0], DIAL[1], DIAL[2], -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, p) * Math.PI * 2),
  tone,
});

function lamp(i: number, on: boolean): Shape[] {
  const [x, y] = DESKS[i];
  return [{ id: `lampu-${i}`, poly: circle(x + 39, y + 6, on ? 3.4 : 2.6), tone: on ? "e" : "muted" }];
}

const me = (at: [number, number] = seatOf(DESKS[0])): Shape => ({ id: "kamu", poly: person(0, at[0], at[1], 9), tone: "a", float: 0.8 });
const others = (where: (i: number) => [number, number], tones: Tone[] = ["c", "b", "d", "e", "c"]): Shape[] =>
  [1, 2, 3, 4, 5].map((i, k) => {
    const [x, y] = where(i);
    return { id: `orang-${i}`, poly: person(i, x, y, 8), tone: tones[k], float: 0.8 };
  });

const timeLabel = (text: string, sub: string): Label[] => [
  { id: "t", x: DIAL[0], y: DIAL[1] - 3, text, size: 13, weight: 700 },
  { id: "s", x: DIAL[0], y: DIAL[1] + 10, text: sub, size: 7, tone: "muted" },
];

const crystal = (): Shape[] => {
  const g = gem(262, 166, 30, 22);
  const top: Pt[] = [g[0], g[1], [262, 166 - 22 * 0.18], [262 - 30 * 0.5 + 4, 166 - 22 * 0.18]];
  return [
    { id: "kristal", poly: g, tone: "b", float: 1.2 },
    { id: "kristal-kilau", poly: top, tone: "a", float: 1.2 },
  ];
};

export const studioScript: Script = {
  id: "studio-hours",
  title: "Studio Hours dalam 30 detik",
  scenes: [
    {
      caption: "Studio Hours adalah lantai kerja bersama. Kamu dapat satu meja dan satu lampu.",
      shapes: [floor, ...desks(), dial, hole, ...lamp(0, false), me()],
      labels: timeLabel("25:00", "siap"),
    },
    {
      caption: "Tekan Mulai. Lampumu menyala selama 25 menit, jadi orang lain tahu kamu sedang fokus.",
      shapes: [floor, ...desks([0]), dial, arc(0.42), hole, ...lamp(0, true), me()],
      labels: timeLabel("14:30", "fokus"),
    },
    {
      caption: "Kreator lain duduk di meja sebelah, masing-masing dengan tugasnya. Kamu tidak berkarya sendirian.",
      shapes: [floor, ...desks([0, 2, 4]), dial, arc(0.68), hole, ...lamp(0, true), ...lamp(2, true), ...lamp(4, true), ...lamp(1, false), ...lamp(3, false), ...lamp(5, false), me(), ...others((i) => seatOf(DESKS[i]))],
      labels: timeLabel("08:00", "fokus"),
    },
    {
      caption: "Sesi bersama mulai serempak setiap pukul :00 dan :30. Semua lampu menyala bersamaan.",
      shapes: [floor, ...desks([0, 1, 2, 3, 4, 5]), dial, arc(1, "a"), hole, ...[0, 1, 2, 3, 4, 5].flatMap((i) => lamp(i, true)), me(), ...others((i) => seatOf(DESKS[i]))],
      labels: [...timeLabel(":30", "fokus bersama"), { id: "semua", x: 112, y: 14, text: "6 lampu menyala", size: 8, tone: "muted" }],
    },
    {
      caption: "Saat istirahat, semua berkumpul di meja bundar untuk menyapa. Tiap sesi yang tuntas menjadi satu kristal.",
      shapes: [
        floor,
        ...desks(),
        { id: "meja-bundar", poly: circle(112, 104, 16), tone: "line", z: -1 },
        dial,
        arc(0.18, "d"),
        hole,
        ...[0, 1, 2, 3, 4, 5].flatMap((i) => lamp(i, false)),
        me([112 + Math.cos(-Math.PI / 2) * 32, 104 + Math.sin(-Math.PI / 2) * 32]),
        ...others((i) => {
          const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
          return [112 + Math.cos(a) * 32, 104 + Math.sin(a) * 32];
        }),
        ...crystal(),
      ],
      labels: [...timeLabel("04:12", "istirahat"), { id: "k", x: 290, y: 166, text: "+1", size: 9, tone: "a", anchor: "start" }],
    },
  ],
};
