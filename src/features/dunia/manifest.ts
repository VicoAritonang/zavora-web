/**
 * Zavora Experience Manifest (ZEM) untuk Rumah Kompak Dago (plan/16 §3.1).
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
  /** titik yang dihadapi saat tiba di ruangan */
  look: Vec2;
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

/** Perabot sebagai kotak tabrakan: empat sisi yang tidak bisa ditembus. */
const box = (x0: number, z0: number, x1: number, z1: number): Wall[] => [
  { a: [x0, z0], b: [x1, z0] },
  { a: [x1, z0], b: [x1, z1] },
  { a: [x1, z1], b: [x0, z1] },
  { a: [x0, z1], b: [x0, z0] },
];

export const FLOORPLAN_VIEWBOX = "-3.5 -3.75 6.8 8.15";

export const manifest = {
  zem: "1.0",
  engine: "dunia" as const,
  karyaId: "w-rumah-dago",
  version: 3,
  title: "Rumah Kompak Dago",
  author: "nadia.arsitek",
  settings: {
    units: "m",
    spawn: { position: [2.4, 0, 0.1] as [number, number, number], yaw: 61 },
    sun: { lat: -6.8915, lng: 107.6107, tz: 7 },
  },
  rooms: [
    { id: "ruang-tamu", label: "Ruang tamu", aliases: ["ruang tamu", "ruang keluarga", "tamu", "sofa", "living"], rect: [-0.7, -3.45, 3, 1], center: [0.9, -0.4], look: [0.9, -3.4], floor: "dalam" },
    { id: "dapur", label: "Dapur & makan", aliases: ["dapur", "kitchen", "makan", "meja makan", "pantry"], rect: [-3.2, -3.45, -0.7, 1], center: [-1.95, 0.55], look: [-1.5, -2.8], floor: "dalam" },
    { id: "lorong", label: "Lorong", aliases: ["lorong", "koridor"], rect: [-2.4, 1, -0.7, 1.87], center: [-1.2, 1.45], look: [-1.2, 3], floor: "dalam" },
    { id: "kamar-utama", label: "Kamar utama", aliases: ["kamar utama", "master", "kamar tidur", "kamar besar", "kamar"], rect: [-0.7, 1, 3, 4.1], center: [0.2, 2.3], look: [1.8, 2.2], floor: "dalam" },
    { id: "kamar-mandi", label: "Kamar mandi", aliases: ["kamar mandi", "toilet", "wc", "bathroom"], rect: [-3.2, 1.87, -1.45, 4.1], center: [-2, 3], look: [-2.9, 2.6], floor: "dalam" },
  ] satisfies Room[],
  /** Graf navigasi antar-ruang lewat titik pintu. */
  links: [
    ["ruang-tamu", "dapur", [-0.7, 0.55]],
    ["dapur", "lorong", [-1.2, 1]],
    ["lorong", "kamar-utama", [-0.7, 1.45]],
    ["lorong", "kamar-mandi", [-1.8, 1.87]],
  ] as [string, string, Vec2][],
  /** Diukur dari sayatan model setinggi dada. Dipakai untuk tabrakan. */
  walls: [
    { a: [-3.2, -3.45], b: [3, -3.45], exterior: true },
    { a: [3, -3.45], b: [3, 4.1], exterior: true },
    { a: [3, 4.1], b: [-3.2, 4.1], exterior: true },
    { a: [-3.2, 4.1], b: [-3.2, -3.45], exterior: true },
    { a: [-3.2, 1], b: [-1.72, 1] },
    { a: [-0.7, 1], b: [3, 1] },
    { a: [-0.7, 1.8], b: [-0.7, 4.1] },
    { a: [-3.2, 1.87], b: [-2.17, 1.87] },
    { a: [-1.45, 1.87], b: [-1.45, 2.72] },
    { a: [-1.45, 2.72], b: [-0.7, 2.72] },
    ...box(-3.2, -3.45, -2.65, 0.2), // meja dapur
    ...box(-3.15, 0.2, -2.4, 0.95), // kulkas
    ...box(-1.8, -1.33, -0.8, 0.15), // pulau dapur
    ...box(-2.35, -3.1, -1.1, -1.85), // meja makan
    ...box(0, -3.21, 1.81, -2.36), // sofa
    ...box(0.47, -1.81, 1.33, -0.94), // meja tamu
    ...box(1.9, -1.2, 2.7, -0.4), // kursi
    ...box(-0.06, 0.45, 1.24, 1), // rak TV
    ...box(0.84, 1.11, 2.36, 3.19), // tempat tidur
    ...box(-0.46, 3.48, 0.76, 4.1), // laci
    ...box(-3.14, 1.03, -2.43, 1.85), // ruang cuci
    ...box(-3.15, 1.94, -2.65, 3.33), // wastafel
    ...box(-3.15, 3.5, -2.4, 4.1), // kloset
    ...box(-1.45, 2.72, -0.7, 4.1), // bak mandi
  ] satisfies Wall[],
  variants: [
    { id: "lantai", label: "Lantai", options: ["Kayu maple", "Kayu jati", "Teraso"] },
    { id: "dinding", label: "Dinding", options: ["Krem", "Hijau sage", "Terakota"] },
  ],
  hotspots: [
    { id: "h-pulau", position: [-1.3, 1.25, -0.6], title: "Pulau dapur", body: "Meja granit gelap jadi pusat ruang. Yang memasak tetap menghadap ruang tamu." },
    { id: "h-teras", position: [0.5, 1.5, -3.35], title: "Bukaan teras", body: "Bukaan dua meter membuat ruang tamu terasa menerus sampai teras." },
    { id: "h-lemari", position: [2.9, 1.5, 2.6], title: "Lemari dinding", body: "Lemari geser mengisi satu sisi kamar, jadi lantainya tetap lapang." },
    { id: "h-bak", position: [-1.1, 1.3, 3.3], title: "Ruang basah", body: "Bak mandi lengkung dipisah kaca buram dari area wastafel." },
  ] satisfies Hotspot[],
  pins: [
    { id: "p1", author: "tara", position: [2.9, 1.7, 1.8], body: "Lemari ini bisa dibuat setinggi plafon supaya tidak ada ruang mati di atasnya.", when: "kemarin" },
    { id: "p2", author: "nadia", position: [-1.3, 1.2, -1.3], body: "Suka banget pulau dapurnya. Satu langkah dari kompor ke meja makan.", when: "3 jam lalu" },
  ] satisfies Pin[],
  tour: [
    { camera: [2.3, 1.6, 0.3], look: [-1, 1.3, -1.5], say: "Selamat datang. Dapur dan ruang tamu menyatu dalam satu bidang." },
    { camera: [1.5, 1.6, -0.5], look: [0.9, 1, -2.8], say: "Ruang tamu menghadap teras. Sofa membelakangi bukaan supaya sirkulasinya bersih." },
    { camera: [-2.1, 1.6, 0.5], look: [-1.3, 1.1, -1.5], say: "Pulau dapur dari granit, meja makan bundar tepat di belakangnya." },
    { camera: [-0.3, 1.6, 2.2], look: [2, 1, 2.2], say: "Kamar utama, dengan lemari geser di sepanjang sisi kanan." },
    { camera: [-2, 1.6, 2.6], look: [-2.3, 1, 4], say: "Kamar mandi: area kering dan bak dipisah kaca buram." },
  ],
  versions: [2, 3],
  health: [
    { ok: true, text: "Diimpor dari glTF, sudah dalam meter" },
    { ok: true, text: "12,9 MB → 2,8 MB (WebP + meshopt)" },
    { ok: true, text: "135 rb segitiga, 37 material" },
    { ok: true, text: "Navigasi: 5 ruang terhubung" },
    { ok: false, text: "Daun pintu dilepas supaya jalur tidak terhalang" },
    { ok: false, text: "Jendela tanpa kaca, ditambahkan saat impor" },
    { ok: true, text: "Titik masuk: ruang tamu" },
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
