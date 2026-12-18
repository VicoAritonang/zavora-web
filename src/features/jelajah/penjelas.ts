import { bar, circle, ngon, radar, rect } from "@/components/poligon/geometry";
import type { Label, Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { cosine, rasaLabel } from "@/lib/core/rasa";
import { RASA_DIMS, type Karya } from "@/lib/core/types";

/**
 * Penjelas Spektrum Rasa & Mood Pad, dari dua karya sungguhan di katalog
 * (satu gambar, satu lagu): bentuk rasa → bentuk kedua → Titik Silang →
 * Mood Pad menyusun ulang.
 */

const C: [number, number] = [98, 104];
const R = 70;
const vec = (k: Karya) => RASA_DIMS.map((d) => k.rasa[d]);

const dimLabels = (dims: number[]): Label[] =>
  dims.map((i) => {
    const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
    const x = C[0] + Math.cos(a) * (R + 12);
    const y = C[1] + Math.sin(a) * (R + 9);
    return { id: `dim-${i}`, x, y, text: rasaLabel(RASA_DIMS[i]), size: 7, tone: "muted" as Tone, anchor: (Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle") as Label["anchor"] };
  });

const grid = (): Shape[] => [
  { id: "kisi-luar", poly: ngon(12, C[0], C[1], R), tone: "line", z: -2 },
  { id: "kisi-dalam", poly: ngon(12, C[0], C[1], R * 0.5), tone: "bg", z: -1 },
];

/** Ikon gambar: bingkai + gunung. */
const picture = (x: number, y: number): Shape[] => [
  { id: "gambar", poly: rect(x, y, 64, 46, 4), tone: "soft" },
  { id: "gambar-gunung", poly: [[x + 8, y + 40], [x + 26, y + 16], [x + 38, y + 30], [x + 46, y + 22], [x + 58, y + 40]], tone: "a" },
];
/** Ikon lagu: lima batang gelombang. */
const song = (x: number, y: number): Shape[] =>
  [14, 26, 36, 22, 12].map((h, i) => ({ id: `lagu-${i}`, poly: rect(x + i * 13, y - h / 2, 8, h, 3), tone: "c" as Tone }));

const cards = (order: number[]): Shape[] =>
  order.map((k, pos) => ({ id: `kartu-${k}`, poly: rect(196, 30 + pos * 36, 104, 28, 5), tone: (["a", "c", "d", "e"] as Tone[])[k] }));

export function jelajahScript(a: Karya, b: Karya): Script {
  const va = vec(a);
  const vb = vec(b);
  const sim = Math.round(cosine(a.rasa, b.rasa) * 100);
  const short = (s: string) => (s.length > 18 ? `${s.slice(0, 17)}…` : s);
  return {
    id: "spektrum-rasa",
    title: "Spektrum Rasa & Mood Pad",
    scenes: [
      {
        caption: `Setiap karya diukur dengan 12 rasa yang sama, apa pun mediumnya. Ini bentuk rasa "${a.title}".`,
        shapes: [...grid(), { id: "rasa-a", poly: radar(va, C[0], C[1], R), tone: "a", opacity: 0.9 }, ...picture(214, 70)],
        labels: [...dimLabels([0, 2, 5, 11]), { id: "ja", x: 246, y: 132, text: short(a.title), size: 7, tone: "muted" }],
      },
      {
        caption: `Lagu juga punya bentuk rasa. Ini "${b.title}", lagu lo-fi dari kamar kos.`,
        shapes: [...grid(), { id: "rasa-a", poly: radar(va, C[0], C[1], R), tone: "a", opacity: 0.35 }, { id: "rasa-b", poly: radar(vb, C[0], C[1], R), tone: "c", opacity: 0.9 }, ...song(216, 96)],
        labels: [...dimLabels([0, 2, 5, 11]), { id: "jb", x: 246, y: 132, text: short(b.title), size: 7, tone: "muted" }],
      },
      {
        caption: `Titik Silang: semakin mirip bentuknya, semakin dekat rasanya, walau mediumnya berbeda. Keduanya ${sim}% mirip.`,
        shapes: [
          ...grid(),
          { id: "rasa-a", poly: radar(va, C[0], C[1], R), tone: "a", opacity: 0.7 },
          { id: "rasa-b", poly: radar(vb, C[0], C[1], R), tone: "c", opacity: 0.7 },
          ...picture(200, 34),
          ...song(208, 156),
          { id: "silang", poly: bar(232, 86, 240, 138, 3), tone: "ink" },
          { id: "simpul", poly: circle(236, 112, 7), tone: "ink" },
        ],
        labels: [{ id: "persen", x: 250, y: 112, text: `${sim}%`, size: 11, weight: 700, anchor: "start" }],
      },
      {
        caption: "Geser Mood Pad: kiri-kanan dari dingin ke hangat, bawah-atas dari tenang ke bergairah. Karya tersusun ulang mengikuti titiknya.",
        shapes: [
          { id: "kisi-luar", poly: rect(24, 34, 140, 140, 10), tone: "soft", z: -2 },
          { id: "kisi-dalam", poly: rect(93, 40, 2, 128), tone: "line", z: -1 },
          { id: "sumbu-x", poly: rect(30, 103, 128, 2), tone: "line", z: -1 },
          { id: "simpul", poly: circle(128, 70, 9), tone: "a" },
          ...cards([0, 1, 2, 3]),
        ],
        labels: [
          { id: "hangat", x: 160, y: 188, text: "hangat →", size: 7, tone: "muted", anchor: "end" },
          { id: "gairah", x: 28, y: 26, text: "↑ bergairah", size: 7, tone: "muted", anchor: "start" },
        ],
      },
      {
        caption: "Titik bergeser, urutannya ikut berubah. Tidak ada genre yang mengurung karya.",
        shapes: [
          { id: "kisi-luar", poly: rect(24, 34, 140, 140, 10), tone: "soft", z: -2 },
          { id: "kisi-dalam", poly: rect(93, 40, 2, 128), tone: "line", z: -1 },
          { id: "sumbu-x", poly: rect(30, 103, 128, 2), tone: "line", z: -1 },
          { id: "simpul", poly: circle(54, 146, 9), tone: "c" },
          ...cards([2, 3, 0, 1]),
        ],
        labels: [
          { id: "hangat", x: 160, y: 188, text: "hangat →", size: 7, tone: "muted", anchor: "end" },
          { id: "gairah", x: 28, y: 26, text: "↑ bergairah", size: 7, tone: "muted", anchor: "start" },
        ],
      },
    ],
  };
}
