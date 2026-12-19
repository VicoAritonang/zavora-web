import { circle, move, rect, scaleAround, wedge, type Pt } from "@/components/poligon/geometry";
import type { Label, Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { bubble, gem, person } from "@/components/poligon/shapes";
import { SUASANA } from "./suasana/tema";

/**
 * Penjelas Studio Hours (5 adegan): dua segmen → tempat umum dengan jadwal
 * milik tempat → tanpa obrolan, cukup angguk → rumah bersama teman (ketuk
 * pintu, obrolan) → kristal tiap sesi. Lambang tempat diambil dari tema yang
 * sama dengan animasi peralihan, jadi bentuknya konsisten di seluruh halaman.
 */

/** Lambang 100×100 dari tema, dipindah ke (cx, cy) dengan ukuran s. */
const lambang = (id: keyof typeof SUASANA, cx: number, cy: number, s: number): Pt[] => scaleAround(move(SUASANA[id].lambang(), cx - 50, cy - 50), cx, cy, s / 100);

const DIAL: [number, number, number] = [262, 92, 38];
const dial: Shape = { id: "jam", poly: circle(DIAL[0], DIAL[1], DIAL[2]), tone: "line" };
const hole: Shape = { id: "lubang", poly: circle(DIAL[0], DIAL[1], DIAL[2] - 9), tone: "bg", z: 1 };
const arc = (p: number, tone: Tone = "a"): Shape => ({ id: "busur", poly: wedge(DIAL[0], DIAL[1], DIAL[2], -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, p) * Math.PI * 2), tone });
const timeLabel = (text: string, sub: string): Label[] => [
  { id: "t", x: DIAL[0], y: DIAL[1] - 3, text, size: 12, weight: 700 },
  { id: "s", x: DIAL[0], y: DIAL[1] + 10, text: sub, size: 7, tone: "muted" },
];

const TEMPAT = [
  ["perpustakaan", 40, "c"],
  ["kafe", 94, "e"],
  ["taman", 148, "d"],
  ["kereta", 202, "b"],
] as const;

/** Rumah sederhana: atap segitiga + badan (satu poligon). */
const rumah = (cx: number, cy: number, s: number): Pt[] => [
  [cx, cy - s],
  [cx + s * 1.05, cy - s * 0.15],
  [cx + s * 0.8, cy - s * 0.15],
  [cx + s * 0.8, cy + s * 0.8],
  [cx - s * 0.8, cy + s * 0.8],
  [cx - s * 0.8, cy - s * 0.15],
  [cx - s * 1.05, cy - s * 0.15],
];

const meja = (x: number, y: number, w: number, id: string, tone: Tone = "line"): Shape => ({ id, poly: rect(x, y, w, 10, 3), tone });
const orang = (k: number, x: number, y: number, tone: Tone, id = `orang-${k}`): Shape => ({ id, poly: person(k, x, y, 8), tone, float: 0.8 });

export const studioScript: Script = {
  id: "studio-hours",
  title: "Studio Hours dalam 30 detik",
  scenes: [
    {
      caption: "Studio Hours punya dua segmen: tempat umum untuk belajar bareng orang asing, dan rumah untuk belajar bareng teman.",
      shapes: [
        ...TEMPAT.map(([id, x, tone]) => ({ id: `tempat-${id}`, poly: lambang(id, x, 70, 40), tone: tone as Tone, float: 0.6 })),
        { id: "rumah", poly: rumah(262, 104, 34), tone: "a", float: 0.6 },
        { id: "pintu", poly: rect(254, 116, 16, 22, 2), tone: "bg", z: 1 },
      ],
      labels: [
        { id: "l1", x: 120, y: 130, text: "tempat umum", size: 9, tone: "muted" },
        { id: "l2", x: 262, y: 158, text: "rumah", size: 9, tone: "muted" },
      ],
    },
    {
      caption: "Pilih tempat: perpustakaan, kafe, taman, atau kereta malam. Jadwal pomodoronya milik tempat, sama untuk semua orang.",
      shapes: [
        { id: "tempat-perpustakaan", poly: lambang("perpustakaan", 40, 40, 34), tone: "c" },
        meja(24, 112, 176, "meja-a"),
        orang(0, 48, 98, "a", "kamu"),
        orang(1, 96, 98, "c"),
        orang(2, 144, 98, "d"),
        orang(3, 72, 136, "e"),
        orang(4, 168, 136, "b"),
        dial,
        arc(0.36),
        hole,
      ],
      labels: [...timeLabel("32:00", "fokus 50/10"), { id: "j", x: 112, y: 40, text: "jadwal milik tempat", size: 8, tone: "muted" }],
    },
    {
      caption: "Di tempat umum tidak ada obrolan. Kalau mau menyapa, cukup mengangguk. Semua orang bisa tenang.",
      shapes: [
        { id: "tempat-perpustakaan", poly: lambang("kafe", 40, 40, 34), tone: "e" },
        meja(24, 112, 176, "meja-a"),
        orang(0, 48, 98, "a", "kamu"),
        orang(1, 96, 98, "c"),
        orang(2, 144, 98, "d"),
        orang(3, 72, 136, "e"),
        orang(4, 168, 136, "b"),
        { id: "gelembung", poly: bubble(110, 54, 46, 22), tone: "muted", opacity: 0.5 },
        { id: "coret", poly: rect(104, 64, 58, 3, 1.5), tone: "a" },
        dial,
        arc(0.82),
        hole,
      ],
      labels: [...timeLabel("04:30", "fokus"), { id: "an", x: 96, y: 82, text: "🙂", size: 11 }],
    },
    {
      caption: "Di rumah, undang teman atau terima yang mengetuk pintu. Ada meja belajar, meja kerja, obrolan, dan timer yang kamu atur.",
      shapes: [
        { id: "rumah", poly: rumah(60, 96, 46), tone: "a" },
        { id: "pintu", poly: rect(50, 112, 20, 30, 2), tone: "bg", z: 1 },
        orang(5, 108, 128, "d", "orang-1"),
        meja(150, 112, 70, "meja-a", "e"),
        meja(232, 112, 70, "meja-b", "c"),
        orang(0, 172, 98, "a", "kamu"),
        orang(2, 200, 98, "c", "orang-2"),
        orang(3, 266, 98, "d", "orang-3"),
        { id: "gelembung", poly: bubble(196, 40, 60, 26), tone: "e" },
      ],
      labels: [
        { id: "a", x: 185, y: 136, text: "meja belajar", size: 7, tone: "muted" },
        { id: "b", x: 267, y: 136, text: "meja kerja", size: 7, tone: "muted" },
        { id: "k", x: 108, y: 106, text: "tok tok", size: 7, tone: "muted" },
        { id: "c", x: 226, y: 56, text: "lanjut bab 3?", size: 7.5 },
      ],
    },
    {
      caption: "Setiap sesi fokus yang tuntas, di mana pun kamu duduk, menjadi satu kristal di kebunmu.",
      shapes: [
        { id: "rumah", poly: rumah(60, 96, 34), tone: "soft" },
        ...TEMPAT.slice(0, 2).map(([id, x, tone]) => ({ id: `tempat-${id}`, poly: lambang(id, x + 100, 150, 26), tone: tone as Tone, opacity: 0.6 })),
        { id: "kristal", poly: gem(230, 96, 52, 40), tone: "b", float: 1.2 },
        { id: "kristal-kilau", poly: gem(230, 86, 30, 16), tone: "a", float: 1.2 },
        orang(0, 150, 96, "a", "kamu"),
      ],
      labels: [{ id: "k", x: 268, y: 96, text: "+1", size: 11, tone: "a", anchor: "start" }],
    },
  ],
};
