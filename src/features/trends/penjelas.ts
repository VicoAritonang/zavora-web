import { rect, star } from "@/components/poligon/geometry";
import type { Label, Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { cup, drop, person } from "@/components/poligon/shapes";

/**
 * Penjelas Trends (5 adegan): tema bulanan → entri dari semua craft →
 * skor 55/45 sebagai batang → podium & piala → lencana untuk semua.
 * Satu entri = satu bentuk yang sama dari awal sampai akhir, jadi mata
 * bisa mengikuti "karyanya" berubah menjadi batang skor lalu naik podium.
 */

const MONTH = 10; // November
const months = (): Shape[] =>
  Array.from({ length: 12 }, (_, i) => ({ id: `bulan-${i}`, poly: rect(22 + i * 24, 16, 16, 10, 2.5), tone: i === MONTH ? "a" : "line", z: -1 }));

const ENTRY_TONES: Tone[] = ["a", "c", "d", "e", "b", "c", "a"];
// skor contoh: [suka, daya tarik] dalam 0..1, sengaja tidak urut supaya podium terasa "dihitung"
const SCORES: [number, number][] = [[0.62, 0.48], [0.9, 0.7], [0.4, 0.35], [0.75, 0.82], [0.3, 0.5], [0.55, 0.3], [0.85, 0.4]];
const total = (i: number) => SCORES[i][0] * 0.55 + SCORES[i][1] * 0.45;
const ranked = SCORES.map((_, i) => i).sort((a, b) => total(b) - total(a));

const scattered: [number, number][] = [[54, 104], [96, 140], [132, 92], [172, 134], [210, 96], [246, 140], [280, 100]];
const entry = (i: number, x: number, y: number, r = 11): Shape => ({ id: `entri-${i}`, poly: person(i, x, y, r), tone: ENTRY_TONES[i], float: 0.8 });

const BASE = 178;
const barX = (i: number) => 34 + i * 40;
function bars(): Shape[] {
  return SCORES.flatMap(([suka, tarik], i) => {
    const h1 = suka * 0.55 * 150;
    const h2 = tarik * 0.45 * 150;
    return [
      { id: `entri-${i}`, poly: rect(barX(i), BASE - h1, 24, h1, 3), tone: "a" as Tone },
      { id: `tarik-${i}`, poly: rect(barX(i), BASE - h1 - h2 - 2, 24, h2, 3), tone: "b" as Tone },
    ];
  });
}

const PODIUM: [number, number, number][] = [[124, 112, 66], [62, 136, 42], [186, 150, 28]]; // [x, y-atas, tinggi] untuk juara 1, 2, 3
function podium(): Shape[] {
  return PODIUM.map(([x, y, h], k) => ({ id: `podium-${k}`, poly: rect(x, y, 56, h + 1, 3), tone: k === 0 ? "soft" : "line", z: -1 }));
}
const winners = (): Shape[] => ranked.slice(0, 3).map((i, k) => entry(i, PODIUM[k][0] + 28, PODIUM[k][1] - 15, 13));
const trophy: Shape = { id: "piala", poly: cup(152, 56, 30), tone: "e", float: 1.4 };

export const trendsScript: Script = {
  id: "trends",
  title: "Cara menang Trends",
  scenes: [
    {
      caption: "Satu tema tiap bulan, untuk semua craft. Bulan ini temanya Hujan.",
      shapes: [...months(), { id: "tema", poly: drop(160, 118, 30), tone: "a", float: 1.2 }],
      labels: [{ id: "nov", x: 22 + MONTH * 24 + 8, y: 36, text: "Nov", size: 7, tone: "muted" }],
    },
    {
      caption: "Ilustrasi, musik, tulisan, 3D: kirim entri dengan craft apa pun, sendiri atau bareng Crew.",
      shapes: [...months(), ...scattered.map(([x, y], i) => entry(i, x, y))],
      labels: [{ id: "n", x: 160, y: 176, text: "284 entri", size: 8, tone: "muted" }],
    },
    {
      caption: "Skor = 55% suka dari sesama kreator + 45% daya tarik: disimpan, dibagikan, dikunjungi.",
      shapes: [...months(), ...bars(), { id: "leg-suka", poly: rect(22, 38, 8, 8, 2), tone: "a" }, { id: "leg-tarik", poly: rect(66, 38, 8, 8, 2), tone: "b" }],
      labels: [
        { id: "suka", x: 34, y: 42.5, text: "suka 55%", size: 7, tone: "muted", anchor: "start" },
        { id: "tarik", x: 78, y: 42.5, text: "daya tarik 45%", size: 7, tone: "muted", anchor: "start" },
      ] satisfies Label[],
    },
    {
      caption: "Tiga besar naik podium dan membawa pulang piala khas bulan itu. Tanpa juri rahasia.",
      shapes: [...months(), ...podium(), ...winners(), trophy],
      labels: PODIUM.map(([x, y, h], k) => ({ id: `juara-${k}`, x: x + 28, y: y + h / 2 + 2, text: String(k + 1), size: 11, weight: 700, tone: "muted" as Tone })),
    },
    {
      caption: "Ada juga Pilihan Komunitas dan Paling Memikat, dan setiap peserta mendapat lencana di Lemari Piala.",
      shapes: [
        ...months(),
        ...podium(),
        ...winners(),
        trophy,
        ...ranked.slice(3).map((i, k) => ({ id: `entri-${i}`, poly: star(5, 250 + (k % 2) * 30, 80 + Math.floor(k / 2) * 34, 10, 4.6), tone: (k % 2 ? "b" : "e") as Tone, float: 0.8 })),
      ],
      labels: [{ id: "lencana", x: 265, y: 158, text: "lencana peserta", size: 7, tone: "muted" }],
    },
  ],
};
