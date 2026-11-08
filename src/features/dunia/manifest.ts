/**
 * Zavora Experience Manifest (ZEM) untuk Rumah Tropis Dago (plan/16 §3.1).
 * Viewer hanya membaca manifest ini. Di produksi manifest dihasilkan
 * pipeline import (IFC → IfcSpace untuk ruangan, navmesh dari Recast).
 * Satuan meter, Y-up. Utara = −Z, Timur = +X.
 */

export type Vec2 = [number, number];

export interface Room {
  id: string;
  label: string;
  aliases: string[];
  rect: [number, number, number, number]; // x0, z0, x1, z1
  center: Vec2;
  floor: "dalam" | "luar";
}

export interface Opening {
  from: number; // jarak sepanjang dinding (m)
  to: number;
  kind: "pintu" | "jendela" | "bukaan";
  sill?: number;
  head?: number;
}

export interface Wall {
  a: Vec2;
  b: Vec2;
  openings?: Opening[];
  exterior?: boolean;
}

export interface Hotspot {
  id: string;
  position: [number, number, number];
  title: string;
  body: string;
}

export interface Pin {
  id: string;
  author: string;
  position: [number, number, number];
  body: string;
  when: string;
}

export const WALL_H = 3;

export const manifest = {
  zem: "1.0",
  engine: "dunia" as const,
  karyaId: "w-rumah-dago",
  version: 3,
  title: "Rumah Tropis Dago",
  author: "nadia.arsitek",
  settings: {
    units: "m",
    spawn: { position: [-4, 0, 9.5] as [number, number, number], yaw: 180 },
    sun: { lat: -6.8915, lng: 107.6107, tz: 7 },
  },
  rooms: [
    { id: "teras", label: "Teras", aliases: ["teras", "depan", "pintu depan", "luar"], rect: [-7, 5, -1, 7.2], center: [-4, 6.1], floor: "luar" },
    { id: "ruang-tamu", label: "Ruang tamu", aliases: ["ruang tamu", "ruang keluarga", "tamu", "sofa", "living"], rect: [-7, 0, -1, 5], center: [-4, 2.6], floor: "dalam" },
    { id: "void", label: "Void tangga", aliases: ["void", "tangga", "skylight"], rect: [-1, 1, 2, 5], center: [0.5, 3], floor: "dalam" },
    { id: "dapur", label: "Dapur & makan", aliases: ["dapur", "kitchen", "makan", "meja makan", "pantry"], rect: [2, 0, 7, 5], center: [4.5, 2.5], floor: "dalam" },
    { id: "lorong", label: "Lorong", aliases: ["lorong", "koridor"], rect: [-1, -2, 3, 1], center: [1, -0.5], floor: "dalam" },
    { id: "kamar-utama", label: "Kamar utama", aliases: ["kamar utama", "master", "kamar tidur utama", "kamar besar"], rect: [-7, -5, -1, 0], center: [-4, -2.5], floor: "dalam" },
    { id: "kamar-anak", label: "Kamar anak", aliases: ["kamar anak", "kamar kedua", "kamar 2", "kamar kecil"], rect: [3, -5, 7, 0], center: [5, -2.5], floor: "dalam" },
    { id: "kamar-mandi", label: "Kamar mandi", aliases: ["kamar mandi", "toilet", "wc", "bathroom"], rect: [-1, -5, 3, -2], center: [1, -3.6], floor: "dalam" },
  ] satisfies Room[],
  /** Graf navigasi antar-ruang lewat titik pintu (pengganti navmesh untuk showcase). */
  links: [
    ["teras", "ruang-tamu", [-4, 5]],
    ["ruang-tamu", "void", [-1, 3]],
    ["void", "dapur", [2, 3]],
    ["void", "lorong", [0.5, 1]],
    ["lorong", "kamar-utama", [-1, -1]],
    ["lorong", "kamar-anak", [3, -1]],
    ["lorong", "kamar-mandi", [1, -2]],
  ] as [string, string, Vec2][],
  walls: [
    // eksterior — depan (selatan, z=5)
    { a: [-7, 5], b: [7, 5], exterior: true, openings: [{ from: 2.4, to: 3.6, kind: "pintu" }, { from: 0.6, to: 2.0, kind: "jendela", sill: 0.5, head: 2.6 }, { from: 4.2, to: 5.6, kind: "jendela", sill: 0.4, head: 2.7 }, { from: 9.5, to: 13.2, kind: "jendela", sill: 0.9, head: 2.4 }] },
    // belakang (utara, z=-5)
    { a: [-7, -5], b: [7, -5], exterior: true, openings: [{ from: 1.5, to: 4.5, kind: "jendela", sill: 0.8, head: 2.4 }, { from: 6.8, to: 7.6, kind: "jendela", sill: 1.6, head: 2.3 }, { from: 11, to: 13, kind: "jendela", sill: 0.8, head: 2.4 }] },
    // barat (x=-7) — bukaan kamar utama disaring kisi kayu
    { a: [-7, -5], b: [-7, 5], exterior: true, openings: [{ from: 1.2, to: 4.0, kind: "jendela", sill: 0.3, head: 2.7 }, { from: 6, to: 8.5, kind: "jendela", sill: 0.6, head: 2.5 }] },
    // timur (x=7)
    { a: [7, -5], b: [7, 5], exterior: true, openings: [{ from: 1.5, to: 3.5, kind: "jendela", sill: 0.9, head: 2.4 }, { from: 6.2, to: 8.8, kind: "jendela", sill: 0.9, head: 2.4 }] },
    // interior
    { a: [-7, 0], b: [-1, 0] },
    { a: [-1, -5], b: [-1, 1], openings: [{ from: 3.5, to: 4.5, kind: "pintu" }] },
    { a: [3, -5], b: [3, 0], openings: [{ from: 3.5, to: 4.5, kind: "pintu" }] },
    { a: [2, 0], b: [7, 0] },
    { a: [-1, -2], b: [3, -2], openings: [{ from: 1.5, to: 2.5, kind: "pintu" }] },
    { a: [-1, 1], b: [0, 1] },
    { a: [1, 1], b: [2, 1] },
    { a: [2, 0], b: [2, 1] },
  ] satisfies Wall[],
  variants: [
    { id: "lantai", label: "Lantai", options: ["Teraso", "Kayu jati"] },
    { id: "dinding", label: "Dinding", options: ["Kapur putih", "Bata ekspos"] },
  ],
  hotspots: [
    { id: "h-void", position: [0.5, 2.4, 3], title: "Void tangga", body: "Skylight 5 m di atas. Udara panas naik dan keluar lewat jalusi atap, seperti cerobong." },
    { id: "h-teritis", position: [-5.5, 2.9, 6.4], title: "Teritisan 1,2 m", body: "Menahan tampias hujan dan matahari siang tanpa menutup pandangan ke kebun." },
    { id: "h-kisi", position: [-6.7, 1.6, -2.4], title: "Kisi kayu barat", body: "Matahari sore disaring jadi garis-garis cahaya. Coba geser jam ke 16.00." },
    { id: "h-dapur", position: [4.6, 1.4, 1.2], title: "Dapur terbuka", body: "Ventilasi silang utara–selatan. Bau masakan tidak terperangkap." },
  ] satisfies Hotspot[],
  pins: [
    { id: "p1", author: "tara", position: [-3.6, 1.7, -4.95], body: "Jendela ini bisa diturunkan ambangnya supaya kelihatan kebun dari kasur.", when: "kemarin" },
    { id: "p2", author: "nadia", position: [6.95, 1.5, 2.2], body: "Suka banget bukaan timurnya. Sarapan pasti hangat di sini.", when: "3 jam lalu" },
  ] satisfies Pin[],
  tour: [
    { camera: [-4, 1.6, 8.5], look: [-4, 1.5, 4], say: "Selamat datang. Rumah ini menghadap selatan, membelakangi matahari sore." },
    { camera: [-4.5, 1.6, 3.6], look: [0, 1.8, 2.5], say: "Ruang tamu terbuka ke void. Tidak ada dinding yang memotong angin." },
    { camera: [0.5, 1.6, 4.2], look: [0.5, 4, 2.4], say: "Void tangga: cahaya turun dari skylight, udara panas naik." },
    { camera: [4.2, 1.6, 4.2], look: [5.5, 1.2, 1], say: "Dapur dan meja makan, satu ruang dengan bukaan timur." },
    { camera: [-2, 1.6, -1.2], look: [-6.5, 1.4, -3], say: "Kamar utama. Kisi kayu barat menyaring matahari sore." },
  ],
  versions: [2, 3],
  health: [
    { ok: true, text: "Dikonversi dari FBX (SketchUp 2025)" },
    { ok: true, text: "Skala: milimeter → meter" },
    { ok: true, text: "1,8 jt segitiga → 312 rb (−83%)" },
    { ok: true, text: "41 kursi dijadikan instance" },
    { ok: true, text: "Navmesh: 8 ruang terhubung" },
    { ok: false, text: "2 jendela tanpa material kaca (ditebak dari nama)" },
    { ok: false, text: "Tekstur 8K di \"sofa\" diperkecil ke 2K" },
    { ok: true, text: "Titik masuk: pintu depan (bisa diubah)" },
  ],
  mobileScore: 86,
};

export type Manifest = typeof manifest;

export function roomArea(r: Room) {
  return Math.abs((r.rect[2] - r.rect[0]) * (r.rect[3] - r.rect[1]));
}

export function roomAt(x: number, z: number): Room | undefined {
  return manifest.rooms.find((r) => x >= r.rect[0] && x <= r.rect[2] && z >= r.rect[1] && z <= r.rect[3]);
}

/** BFS di graf pintu → titik-titik jalan. */
export function pathBetween(fromRoom: string, toRoom: string): Vec2[] {
  if (fromRoom === toRoom) return [];
  const adj = new Map<string, { to: string; via: Vec2 }[]>();
  for (const [a, b, via] of manifest.links) {
    adj.set(a, [...(adj.get(a) ?? []), { to: b, via }]);
    adj.set(b, [...(adj.get(b) ?? []), { to: a, via }]);
  }
  const prev = new Map<string, { from: string; via: Vec2 }>();
  const q = [fromRoom];
  const seen = new Set(q);
  while (q.length) {
    const cur = q.shift()!;
    if (cur === toRoom) break;
    for (const n of adj.get(cur) ?? []) {
      if (seen.has(n.to)) continue;
      seen.add(n.to);
      prev.set(n.to, { from: cur, via: n.via });
      q.push(n.to);
    }
  }
  const pts: Vec2[] = [];
  let cur = toRoom;
  while (prev.has(cur)) {
    const p = prev.get(cur)!;
    pts.unshift(p.via);
    cur = p.from;
  }
  return pts;
}

/**
 * Posisi matahari nyata (algoritma NOAA ringkas).
 * Mengembalikan elevasi & azimut (derajat, azimut dari utara searah jarum jam).
 */
export function sunPosition(hour: number, month: number, lat = manifest.settings.sun.lat, lng = manifest.settings.sun.lng, tz = manifest.settings.sun.tz) {
  const rad = Math.PI / 180;
  const N = Math.round((month - 1) * 30.4 + 15);
  const decl = 23.44 * Math.sin(rad * (360 / 365) * (284 + N));
  const B = rad * (360 / 365) * (N - 81);
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const tc = 4 * (lng - 15 * tz) + eot;
  const lst = hour + tc / 60;
  const hra = 15 * (lst - 12);
  const sinEl = Math.sin(rad * decl) * Math.sin(rad * lat) + Math.cos(rad * decl) * Math.cos(rad * lat) * Math.cos(rad * hra);
  const el = Math.asin(sinEl);
  let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(rad * decl) * Math.cos(rad * lat) - Math.cos(rad * decl) * Math.sin(rad * lat) * Math.cos(rad * hra)) / Math.cos(el))));
  if (hra > 0) az = 2 * Math.PI - az;
  return { elevation: el / rad, azimuth: az / rad };
}

/** Vektor arah ke matahari di ruang dunia (utara = −Z, timur = +X). */
export function sunVector(hour: number, month: number): [number, number, number] {
  const { elevation, azimuth } = sunPosition(hour, month);
  const e = (elevation * Math.PI) / 180;
  const a = (azimuth * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}
