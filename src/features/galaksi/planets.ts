import type { Karya, RasaDim } from "@/lib/core/types";
import { rng } from "@/lib/utils";

/**
 * Enam Planet Rasa. Setiap planet adalah satu suasana dari Spektrum Rasa,
 * dengan permukaan, atmosfer, dan "perilaku" sendiri (bernapas, berdenyut,
 * membeku, bergemuruh). Karya mengorbit planet yang paling sesuai rasanya:
 * makin dekat ke planet, makin kuat rasanya.
 */

export type PlanetId = "temaram" | "hiruk" | "teduh" | "gulali" | "hening" | "gelegar";

export interface Planet {
  id: PlanetId;
  name: string;
  /** dua rasa utama, untuk label */
  vibe: string;
  line: string;
  weights: Partial<Record<RasaDim, number>>;
  pos: [number, number, number];
  radius: number;
  /** indeks gaya shader permukaan */
  style: number;
  /** warna permukaan: dasar, tengah, sorot/emisi */
  colors: [string, string, string];
  atmo: string;
  /** cincin: 0 debu lentera, 1 pita pastel, 2 listrik */
  ring?: { inner: number; outer: number; tilt: number; color: string; kind: 0 | 1 | 2 };
  spin: number;
  tilt: number;
}

export const PLANETS: Planet[] = [
  {
    id: "temaram",
    name: "Temaram",
    vibe: "melankolis · hangat",
    line: "Senja yang tidak pernah selesai. Lautan amber berayun pelan di bawah langit ungu, dan lentera kecil terus naik dari permukaannya.",
    weights: { melankolis: 1, hangat: 0.8, nostalgia: 0.35 },
    pos: [-34, -3, -12],
    radius: 4.4,
    style: 0,
    colors: ["#2a1240", "#e58a4e", "#ffd49a"],
    atmo: "#ff9f6b",
    ring: { inner: 1.45, outer: 2.25, tilt: 0.42, color: "#ffc48a", kind: 0 },
    spin: 0.03,
    tilt: 0.3,
  },
  {
    id: "hiruk",
    name: "Hiruk",
    vibe: "riuh · kota",
    line: "Planet yang tidak pernah tidur. Kota menyala di sisi malamnya dan berdenyut seperti bass dari angkot terakhir.",
    weights: { riuh: 1, urban: 1, futuristik: 0.25 },
    pos: [32, 6, -27],
    radius: 3.9,
    style: 1,
    colors: ["#0b0b22", "#ff4fb8", "#4fe6ff"],
    atmo: "#ff5fc8",
    spin: 0.07,
    tilt: 0.2,
  },
  {
    id: "teduh",
    name: "Teduh",
    vibe: "tenang · organik",
    line: "Planet lumut yang bernapas. Urat cahaya hijau mengalir di bawah awan tipis; semuanya bergerak, tapi pelan sekali.",
    weights: { tenang: 1, organik: 1, lembut: 0.4 },
    pos: [34, -5, 12],
    radius: 4.8,
    style: 2,
    colors: ["#0d3b3a", "#4f9a52", "#b6ffcf"],
    atmo: "#8dffc0",
    spin: 0.02,
    tilt: 0.15,
  },
  {
    id: "gulali",
    name: "Gulali",
    vibe: "ceria · nostalgia",
    line: "Raksasa gas warna permen kapas. Pitanya berputar seperti jingle masa kecil, dan cincinnya berkilau.",
    weights: { ceria: 1, nostalgia: 0.8, hangat: 0.3 },
    pos: [0, 4, 40],
    radius: 5.2,
    style: 3,
    colors: ["#ff9cc6", "#9ff0dc", "#fff0a8"],
    atmo: "#ffc6e6",
    ring: { inner: 1.4, outer: 2.4, tilt: -0.2, color: "#ffd9ec", kind: 1 },
    spin: 0.06,
    tilt: 0.45,
  },
  {
    id: "hening",
    name: "Hening",
    vibe: "sunyi · lembut",
    line: "Planet kristal yang membeku dalam diam. Retakan esnya memancarkan cahaya biru, dan aurora menyala di kedua kutubnya.",
    weights: { sunyi: 1, lembut: 0.6, melankolis: 0.3 },
    pos: [-33, 8, 28],
    radius: 4,
    style: 4,
    colors: ["#5f86c0", "#e8f4ff", "#9ff3ff"],
    atmo: "#a8dcff",
    spin: 0.01,
    tilt: 0.25,
  },
  {
    id: "gelegar",
    name: "Gelegar",
    vibe: "tegang · futuristik",
    line: "Planet badai. Awan gelap berpusar mengelilingi matanya, dan petir menyambar tanpa jadwal.",
    weights: { tegang: 1, futuristik: 1, riuh: 0.2 },
    pos: [-7, -7, -39],
    radius: 4.3,
    style: 5,
    colors: ["#0a1030", "#3a4fa8", "#c8f0ff"],
    atmo: "#7a9cff",
    ring: { inner: 1.6, outer: 1.95, tilt: -0.35, color: "#9fe8ff", kind: 2 },
    spin: 0.09,
    tilt: 0.1,
  },
];

export const findPlanet = (id: string) => PLANETS.find((p) => p.id === id);

/** Seberapa kuat sebuah karya membawa suasana planet (0–1). */
export function affinity(k: Karya, p: Planet) {
  let s = 0;
  let w = 0;
  for (const [d, x] of Object.entries(p.weights) as [RasaDim, number][]) {
    s += k.rasa[d] * x;
    w += x;
  }
  return s / w;
}

export function planetOf(k: Karya): Planet {
  return PLANETS.reduce((best, p) => (affinity(k, p) > affinity(k, best) ? p : best), PLANETS[0]);
}

/** Planet untuk sebuah rasa (mis. dari `?mood=` atau Zavai): id planet, atau rasa dengan bobot terbesar. */
export function planetForMood(mood: string): Planet | undefined {
  return findPlanet(mood) ?? [...PLANETS].sort((a, b) => (b.weights[mood as RasaDim] ?? 0) - (a.weights[mood as RasaDim] ?? 0)).find((p) => p.weights[mood as RasaDim]);
}

type V3 = [number, number, number];

export interface Orbit {
  planet: Planet;
  affinity: number;
  r: number;
  phase: number;
  /** radian per detik */
  speed: number;
  u: V3;
  v: V3;
}

const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * Orbit tiap karya: yang paling kuat rasanya paling dekat ke planet.
 * Kemiringan sedikit acak (deterministik) supaya sistemnya terlihat seperti
 * cakram tebal, bukan satu bidang datar. Kecepatan mengikuti jarak (Kepler kasar).
 */
export function layoutOrbits(pool: Karya[]): Map<string, Orbit> {
  const groups = new Map<PlanetId, { k: Karya; a: number }[]>();
  for (const k of pool) {
    const p = planetOf(k);
    groups.set(p.id, [...(groups.get(p.id) ?? []), { k, a: affinity(k, p) }]);
  }
  const out = new Map<string, Orbit>();
  for (const p of PLANETS) {
    const list = (groups.get(p.id) ?? []).sort((x, y) => y.a - x.a || x.k.id.localeCompare(y.k.id));
    const n = list.length;
    list.forEach(({ k, a }, i) => {
      const r = rng(k.art.seed + 31);
      const radius = p.radius * (1.75 + 2.6 * Math.pow(n > 1 ? i / (n - 1) : 0, 0.85)) + (r() - 0.5) * 0.6;
      const incl = p.tilt + (r() - 0.5) * 0.55;
      const node = r() * Math.PI * 2;
      const nrm = norm([Math.sin(incl) * Math.cos(node), Math.cos(incl), Math.sin(incl) * Math.sin(node)]);
      const u = norm(cross(nrm, [0, 0, 1]));
      const v = cross(nrm, u);
      out.set(k.id, { planet: p, affinity: a, r: radius, phase: i * 2.39996 + r() * 0.6, speed: 1.6 / Math.pow(radius, 1.2), u, v });
    });
  }
  return out;
}

/** Posisi pada orbit di waktu `t` (ditulis ke `out`). */
export function orbitPosition(o: Orbit, t: number, out: { set: (x: number, y: number, z: number) => unknown }) {
  const a = o.phase + o.speed * t;
  const c = Math.cos(a) * o.r;
  const s = Math.sin(a) * o.r;
  out.set(o.planet.pos[0] + c * o.u[0] + s * o.v[0], o.planet.pos[1] + c * o.u[1] + s * o.v[1], o.planet.pos[2] + c * o.u[2] + s * o.v[2]);
}
