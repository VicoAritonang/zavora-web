import type { ZoneId } from "@/lib/studio/protocol";
import { hashString } from "@/lib/utils";
import type { Seat } from "./parts";

/**
 * Denah studio: satu lantai, lima zona. Koordinat dalam satuan viewBox
 * 1000 × 640; avatar diletakkan di atasnya sebagai persentase sehingga
 * denah ikut mengecil di layar HP.
 */

export const MAP_W = 1000;
export const MAP_H = 640;

export interface Pt {
  x: number;
  y: number;
}

export interface Table {
  id: string;
  x: number;
  y: number;
  topic: string;
  host: string;
  seats: Pt[];
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  short: string;
  tagline: string;
  rule: string;
  icon: string;
  rect: { x: number; y: number; w: number; h: number };
  /** Kursi umum zona (bukan meja diskusi). */
  seats: Pt[];
  hue: string;
}

const ring = (cx: number, cy: number, r: number, n: number, start = -Math.PI / 2): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = start + (i / n) * Math.PI * 2;
    return { x: Math.round(cx + Math.cos(a) * r), y: Math.round(cy + Math.sin(a) * r) };
  });

/** Meja kerja 3 × 3: kursi berada di bawah meja (avatar menghadap layar). */
export const DESKS: Pt[] = Array.from({ length: 9 }, (_, i) => ({ x: 105 + (i % 3) * 150, y: 120 + Math.floor(i / 3) * 100 }));

export const TABLES: Table[] = [
  { id: "meja-kritik", x: 590, y: 375, topic: "Kritik cepat: bawa 1 karya, pulang dengan 3 saran", host: "nadia", seats: ring(590, 375, 50, 5) },
  { id: "meja-harga", x: 705, y: 470, topic: "Ngobrolin harga komisi, kontrak, dan revisi", host: "tara", seats: ring(705, 470, 50, 5) },
  { id: "meja-trend", x: 590, y: 560, topic: "Bengkel ide Trends #47 “Hujan”", host: "dita", seats: ring(590, 560, 46, 5, -Math.PI / 3) },
];

export const ZONES: ZoneDef[] = [
  {
    id: "kerja",
    name: "Ruang Kerja",
    short: "Kerja",
    tagline: "Meja-meja dengan lampu sendiri. Lampumu menyala saat kamu fokus.",
    rule: "Obrolan dibuka saat istirahat",
    icon: "💻",
    rect: { x: 20, y: 20, w: 480, h: 360 },
    seats: DESKS,
    hue: "#f2c46d",
  },
  {
    id: "perpustakaan",
    name: "Perpustakaan",
    short: "Perpus",
    tagline: "Rak bersama, cahaya jendela, dan hening total. Untuk kerja dalam.",
    rule: "Hening total",
    icon: "📚",
    rect: { x: 520, y: 20, w: 460, h: 250 },
    seats: [
      ...[620, 680, 740].flatMap((x) => [{ x, y: 150 }, { x, y: 222 }]),
      ...[840, 900].flatMap((x) => [{ x, y: 150 }, { x, y: 222 }]),
    ],
    hue: "#9bb4ff",
  },
  {
    id: "diskusi",
    name: "Meja Diskusi",
    short: "Diskusi",
    tagline: "Meja bundar dengan topik. Duduk, dengarkan, ikut bicara kapan saja.",
    rule: "Ngobrol bebas",
    icon: "💬",
    rect: { x: 520, y: 290, w: 250, h: 330 },
    seats: TABLES.flatMap((t) => t.seats),
    hue: "#ff9ab0",
  },
  {
    id: "meeting",
    name: "Ruang Meeting",
    short: "Meeting",
    tagline: "Ruang kaca untuk Crew: agenda, papan tempel, dan pintu yang bisa ditutup.",
    rule: "Ngobrol bebas",
    icon: "🗂️",
    rect: { x: 790, y: 290, w: 190, h: 330 },
    seats: [0, 1, 2, 3].flatMap((i) => [{ x: 840, y: 392 + i * 52 }, { x: 930, y: 392 + i * 52 }]),
    hue: "#7bd8b4",
  },
  {
    id: "pantry",
    name: "Dapur & Teras",
    short: "Dapur",
    tagline: "Kopi, air putih, dan peregangan. Istirahat yang benar juga bagian dari kerja.",
    rule: "Ngobrol bebas",
    icon: "☕",
    rect: { x: 20, y: 400, w: 480, h: 220 },
    seats: [
      { x: 260, y: 470 }, { x: 310, y: 470 }, { x: 360, y: 470 },
      { x: 250, y: 560 }, { x: 310, y: 575 }, { x: 370, y: 560 },
      { x: 440, y: 500 }, { x: 445, y: 575 }, { x: 70, y: 580 },
    ],
    hue: "#ffb38a",
  },
];

export const ZONE: Record<ZoneId, ZoneDef> = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<ZoneId, ZoneDef>;

export interface Placed {
  seat: Seat;
  at: Pt;
}

/**
 * Dudukkan semua orang. Kamu lebih dulu (di meja yang kamu pilih), lalu orang
 * lain di kursi pilihan hash id-nya, bergeser ke kursi kosong berikutnya.
 * Hasilnya stabil: orang tidak melompat kursi saat orang lain datang.
 */
export function placeSeats(seats: Seat[], me: { zone: ZoneId; spot: string | null; seat: Seat }) {
  const taken = new Map<ZoneId, Set<number>>();
  const placed: Placed[] = [];
  const overflow: Partial<Record<ZoneId, number>> = {};
  const poolOf = (z: ZoneId) => ZONE[z].seats;
  const take = (z: ZoneId, preferred: number) => {
    const pool = poolOf(z);
    const used = taken.get(z) ?? new Set<number>();
    taken.set(z, used);
    for (let k = 0; k < pool.length; k++) {
      const i = (preferred + k) % pool.length;
      if (!used.has(i)) {
        used.add(i);
        return pool[i];
      }
    }
    return null;
  };

  // Kursiku: meja diskusi yang dipilih, atau kursi tengah zona.
  let myIndex = me.zone === "kerja" ? 4 : 0;
  if (me.zone === "diskusi" && me.spot) {
    const offset = TABLES.slice(0, Math.max(0, TABLES.findIndex((t) => t.id === me.spot))).reduce((n, t) => n + t.seats.length, 0);
    myIndex = offset;
  }
  const mine = take(me.zone, myIndex);
  if (mine) placed.push({ seat: me.seat, at: mine });

  for (const s of seats) {
    if (s.me) continue;
    const at = take(s.zone, hashString(s.id) % poolOf(s.zone).length);
    if (at) placed.push({ seat: s, at });
    else overflow[s.zone] = (overflow[s.zone] ?? 0) + 1;
  }
  return { placed, overflow };
}

/** Warna langit menurut jam lokal, untuk jendela di denah. */
export function skyAt(hour: number): { top: string; bottom: string; night: boolean } {
  if (hour < 5 || hour >= 20) return { top: "#0b1030", bottom: "#1c1a46", night: true };
  if (hour < 8) return { top: "#ffb38a", bottom: "#ffe2c4", night: false };
  if (hour < 16) return { top: "#6fb2ff", bottom: "#cfe7ff", night: false };
  if (hour < 18) return { top: "#ff9a6b", bottom: "#ffd29a", night: false };
  return { top: "#5a2f8f", bottom: "#ff8a6b", night: false };
}
