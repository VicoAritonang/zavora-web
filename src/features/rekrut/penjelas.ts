import { bar, circle, rect, star, type Pt } from "@/components/poligon/geometry";
import type { Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { envelope, pennant, person } from "@/components/poligon/shapes";

/**
 * Penjelas Crew & Peluang (5 adegan): panji → kartu kreator → amplop
 * terbang ke meja → geser kanan/kiri → kursi penuh & rilis.
 */

const TABLE: Pt = [214, 108];
const SEATS = 5;
const seat = (i: number, r = 50): Pt => {
  const a = -Math.PI / 2 + (i / SEATS) * Math.PI * 2;
  return [TABLE[0] + Math.cos(a) * r, TABLE[1] + Math.sin(a) * r];
};
const CARD_TONES: Tone[] = ["c", "d", "b"];

const base = (): Shape[] => [
  { id: "tiang", poly: bar(40, 30, 40, 180, 2.6), tone: "ink", z: -1 },
  { id: "panji", poly: pennant(41, 30, 52, 32), tone: "a" },
  { id: "meja", poly: circle(TABLE[0], TABLE[1], 34), tone: "soft", z: -2 },
];
const emptySeats = (filled: number[] = []): Shape[] =>
  Array.from({ length: SEATS }, (_, i) => {
    const [x, y] = seat(i);
    return { id: `kursi-${i}`, poly: circle(x, y, 10), tone: "line", opacity: filled.includes(i) ? 0.35 : 1, z: -1 };
  });
const owner = (): Shape => {
  const [x, y] = seat(0);
  return { id: "ketua", poly: star(5, x, y, 11, 5), tone: "e", float: 0.8 };
};

export const crewScript: Script = {
  id: "crew",
  title: "Dari panji ke meja bundar",
  scenes: [
    {
      caption: "Ketua mengibarkan panji: proyek apa, kapan tenggatnya, dan kursi apa saja yang dibutuhkan.",
      shapes: [...base(), ...emptySeats([0]), owner()],
      labels: [{ id: "kursi", x: TABLE[0], y: TABLE[1] + 3, text: "4 kursi kosong", size: 7, tone: "muted" }],
    },
    {
      caption: "Kreator mengirim kartu: karyanya di depan sebagai bukti, alamatnya di belakang. Bukan CV.",
      shapes: [...base(), ...emptySeats([0]), owner(), ...CARD_TONES.map((t, i) => ({ id: `kartu-${i}`, poly: rect(104 + i * 10, 52 + i * 32, 36, 46, 5), tone: t, float: 0.6 }))],
    },
    {
      caption: "Kartu disegel dalam amplop, lalu terbang ke meja ketua.",
      shapes: [...base(), ...emptySeats([0]), owner(), ...CARD_TONES.map((t, i) => ({ id: `kartu-${i}`, poly: envelope(130 + i * 10, 84 + i * 18, 34, 22), tone: t }))],
    },
    {
      caption: "Ketua menggeser kartu ke kanan untuk menerimanya ke kursi, atau ke kiri untuk disimpan dulu.",
      shapes: [
        ...base(),
        ...emptySeats([0, 1, 2]),
        owner(),
        { id: "kartu-0", poly: person(1, ...seat(1), 10), tone: "c", float: 0.8 },
        { id: "kartu-1", poly: person(3, ...seat(2), 10), tone: "d", float: 0.8 },
        { id: "kartu-2", poly: envelope(70, 150, 30, 20), tone: "b", opacity: 0.45 },
      ],
      labels: [{ id: "simpan", x: 85, y: 182, text: "disimpan", size: 7, tone: "muted" }],
    },
    {
      caption: "Kursi penuh: Crew mulai bekerja, lalu merilis karyanya bersama.",
      shapes: [
        ...base(),
        ...emptySeats([0, 1, 2, 3, 4]),
        owner(),
        { id: "kartu-0", poly: person(1, ...seat(1), 10), tone: "c", float: 0.8 },
        { id: "kartu-1", poly: person(3, ...seat(2), 10), tone: "d", float: 0.8 },
        { id: "kartu-2", poly: person(4, ...seat(3), 10), tone: "b", float: 0.8 },
        { id: "baru", poly: person(0, ...seat(4), 10), tone: "a", float: 0.8 },
        { id: "rilis", poly: star(8, TABLE[0], TABLE[1], 24, 11), tone: "e", float: 1.2 },
      ],
      labels: [{ id: "r", x: TABLE[0], y: TABLE[1] + 44 + 30, text: "rilis", size: 8, tone: "muted" }],
    },
  ],
};
