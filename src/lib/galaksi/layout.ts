import { rng } from "@/lib/utils";

/**
 * Tata letak satu galaksi, deterministik (sama di server, klien, dan tes):
 *
 *   slot planet    spiral Vogel (sudut emas), jadi planet ke-n selalu
 *                  mendapat tempat yang sama dan tidak menabrak tetangganya
 *   karya pilihan  bulan kecil di orbit rapat sekeliling planet
 *   asteroid       sabuk tebal di luar bulan; tiap anggota satu batu
 */

export type V3 = [number, number, number];

const GOLDEN = 2.399963229728653;
export const SLOT_BASE = 34;
export const SLOT_SPREAD = 19;

export function slotPosition(slot: number): V3 {
  const a = slot * GOLDEN + 0.6;
  const r = SLOT_BASE + SLOT_SPREAD * Math.sqrt(slot);
  // sedikit naik-turun supaya galaksi tidak terasa seperti piring datar
  return [Math.cos(a) * r, Math.sin(slot * 1.7) * 4, Math.sin(a) * r];
}

/** Planet membesar mengikuti jumlah anggota (logaritmik, dibatasi). */
export const planetRadius = (members: number) => 3.2 + Math.min(2.4, Math.log10(members + 1) * 0.85);

/** Jari-jari terluar sistem planet (sabuk asteroid), untuk jarak aman & kamera. */
export const systemRadius = (radius: number) => radius * BELT_OUTER;

export const MOON_INNER = 1.55;
export const MOON_OUTER = 1.95;
export const BELT_INNER = 2.25;
export const BELT_OUTER = 2.9;

export interface Orbit {
  center: V3;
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

function orbit(center: V3, r: number, incl: number, node: number, phase: number): Orbit {
  const n = norm([Math.sin(incl) * Math.cos(node), Math.cos(incl), Math.sin(incl) * Math.sin(node)]);
  const u = norm(cross(n, [0, 0, 1]));
  const v = cross(n, u);
  // Kepler kasar: makin jauh makin lambat
  return { center, r, phase, speed: 1.6 / Math.pow(r, 1.2), u, v };
}

/** Bulan karya pilihan: urutan pertama paling dekat ke planet. */
export function moonOrbits(center: V3, radius: number, n: number, seed: number): Orbit[] {
  const r = rng(seed * 13 + 7);
  return Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0;
    return orbit(center, radius * (MOON_INNER + (MOON_OUTER - MOON_INNER) * t), 0.25 + (r() - 0.5) * 0.5, r() * Math.PI * 2, i * GOLDEN);
  });
}

/** Sabuk asteroid: bidangnya hampir sama, ketebalan dari jitter kecil. */
export function beltOrbits(center: V3, radius: number, n: number, seed: number): Orbit[] {
  const r = rng(seed * 31 + 3);
  const tilt = 0.18 + r() * 0.2;
  const node = r() * Math.PI * 2;
  return Array.from({ length: n }, (_, i) => orbit(center, radius * (BELT_INNER + (BELT_OUTER - BELT_INNER) * r()), tilt + (r() - 0.5) * 0.12, node + (r() - 0.5) * 0.2, i * GOLDEN + r()));
}

/** Posisi pada orbit di waktu `t` (ditulis ke `out`, mis. THREE.Vector3). */
export function orbitPosition(o: Orbit, t: number, out: { set: (x: number, y: number, z: number) => unknown }) {
  const a = o.phase + o.speed * t;
  const c = Math.cos(a) * o.r;
  const s = Math.sin(a) * o.r;
  out.set(o.center[0] + c * o.u[0] + s * o.v[0], o.center[1] + c * o.u[1] + s * o.v[1], o.center[2] + c * o.u[2] + s * o.v[2]);
}

/** Slot kosong terkecil (server memakai logika yang sama di SQL). */
export function firstFreeSlot(taken: number[], max: number) {
  const set = new Set(taken);
  for (let i = 0; i < max; i++) if (!set.has(i)) return i;
  return -1;
}

/** Seed angka dari string (id planet, handle) untuk variasi deterministik. */
export const seedOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
