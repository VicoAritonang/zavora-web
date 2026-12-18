import { ngon, radar } from "@/components/poligon/geometry";
import type { Script, Shape, Tone } from "@/components/poligon/Penjelas";
import { star } from "@/components/poligon/geometry";
import { RASA_DIMS, type Karya } from "@/lib/core/types";
import { rasaLabel } from "@/lib/core/rasa";
import type { Rasa12 } from "./art";

/**
 * Penjelas Sidik Rasa, disusun dari karya kreator itu sendiri: tiga karya
 * → ditumpuk → rata-ratanya menjadi tanda tangan. Kreator tanpa karya
 * memakai bentuk contoh.
 */

const TONES: Tone[] = ["a", "c", "d"];
const short = (s: string) => (s.length > 16 ? `${s.slice(0, 15)}…` : s);

export function sidikScript(name: string, works: Pick<Karya, "rasa" | "title">[], rasa: Rasa12): Script {
  const first = name.split(" ")[0];
  const sample = works.slice(0, 3);
  const vecs = sample.length
    ? sample.map((k) => RASA_DIMS.map((d) => k.rasa[d]))
    : [0, 1, 2].map((s) => rasa.values.map((v, i) => Math.max(0.1, Math.min(1, v + Math.sin(i * 1.3 + s * 2) * 0.3))));
  const titles = sample.length ? sample.map((k) => short(k.title)) : ["Karya 1", "Karya 2", "Karya 3"];
  const xs = [58, 160, 262];
  const grids = (cx: (i: number) => number, r: number): Shape[] => vecs.map((_, i) => ({ id: `kisi-${i}`, poly: ngon(12, cx(i), 98, r), tone: "line" as Tone, z: -1 }));
  const avg = rasa.values;
  const shifted = avg.map((v, i) => Math.max(0.1, Math.min(1, v * 0.85 + (i % 4 === 0 ? 0.25 : 0))));
  const topLabels = rasa.top.map((d, k) => {
    const i = RASA_DIMS.indexOf(d);
    const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
    const rr = 74 * (0.14 + 0.86 * avg[i]) + 14;
    return { id: `top-${k}`, x: 160 + Math.cos(a) * rr, y: 100 + Math.sin(a) * rr, text: rasaLabel(d), size: 8, anchor: (Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle") as "start" | "end" | "middle" };
  });

  return {
    id: "sidik-rasa",
    title: `Sidik Rasa ${first}`,
    scenes: [
      {
        caption: `Setiap karya punya 12 rasa: hangat, tenang, riuh, nostalgia, dan seterusnya. Ini ${vecs.length} karya ${first}.`,
        shapes: [...grids((i) => xs[i], 40), ...vecs.map((v, i) => ({ id: `karya-${i}`, poly: radar(v, xs[i], 98, 40), tone: TONES[i], float: 0.6 }))],
        labels: titles.map((t, i) => ({ id: `judul-${i}`, x: xs[i], y: 160, text: t, size: 8, tone: "muted" as Tone })),
      },
      {
        caption: "Bentuk rasa ketiganya ditumpuk di satu titik. Di bagian yang bertumpuk, rasanya sama.",
        shapes: [...grids(() => 160, 80), ...vecs.map((v, i) => ({ id: `karya-${i}`, poly: radar(v, 160, 98, 80), tone: TONES[i], opacity: 0.5 }))],
      },
      {
        caption: `Rata-ratanya menjadi Sidik Rasa: bentuk yang khas untuk ${first}, bukan logo yang diberi warna lain.`,
        shapes: [{ id: "kisi-0", poly: ngon(12, 160, 100, 74), tone: "line", z: -1 }, ...vecs.map((_, i) => ({ id: `karya-${i}`, poly: radar(avg, 160, 100, 74), tone: "a" as Tone, opacity: i === 0 ? 1 : 0 }))],
        labels: topLabels,
      },
      {
        caption: `Setiap kali ${first} merilis karya baru, bentuknya ikut bergeser. Profil yang hidup, bukan foto yang diam.`,
        shapes: [
          { id: "kisi-0", poly: ngon(12, 160, 100, 74), tone: "line", z: -1 },
          { id: "karya-0", poly: radar(shifted, 160, 100, 74), tone: "a" },
          { id: "baru", poly: star(5, 262, 52, 13, 6), tone: "e", float: 1.2 },
        ],
        labels: [{ id: "baru-l", x: 262, y: 74, text: "karya baru", size: 8, tone: "muted" }],
      },
    ],
  };
}
