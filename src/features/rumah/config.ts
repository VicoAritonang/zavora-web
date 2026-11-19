import type { Craft, Creator } from "@/lib/core/types";
import { hashString } from "@/lib/utils";

/**
 * Rumah Kreator: profil sebagai rumah yang bisa dikunjungi. Empat ruangan
 * digeser seperti lobi game; pemilik bebas menata dinding, lantai, jendela,
 * perabot, galeri, dan penghuninya. Rumah kreator lain punya tatanan bawaan
 * yang diturunkan dari craft dan warna mereka, jadi tidak ada dua rumah yang sama.
 */

export const ROOMS = [
  { id: "studio", label: "Studio", hint: "Meja kerja" },
  { id: "galeri", label: "Galeri", hint: "Dinding karya" },
  { id: "piala", label: "Prestasi", hint: "Rak piala" },
  { id: "tamu", label: "Ruang Tamu", hint: "Buku tamu" },
] as const;
export type RoomId = (typeof ROOMS)[number]["id"];

export const WALLS = {
  krem: { label: "Krem", back: "#efe6d6", side: "#e2d6c1", trim: "#cbb994" },
  sage: { label: "Sage", back: "#d9e3d2", side: "#c6d3bd", trim: "#9fb394" },
  terakota: { label: "Terakota", back: "#e9c3ab", side: "#dcac90", trim: "#b97f5e" },
  lavender: { label: "Lavender", back: "#e4dcfa", side: "#d2c6f3", trim: "#a593e3" },
  langit: { label: "Biru Langit", back: "#d6e6f2", side: "#c0d6e8", trim: "#8fb0cc" },
  malam: { label: "Biru Malam", back: "#2b2f52", side: "#222543", trim: "#474c80" },
  bata: { label: "Bata Ekspos", back: "#c98b6c", side: "#b5765a", trim: "#8f553c" },
  kayu: { label: "Panel Kayu", back: "#c8a27c", side: "#b48c66", trim: "#8a6443" },
} as const;
export type WallId = keyof typeof WALLS;

export const FLOORS = {
  kayu: { label: "Parket kayu", base: "#b07c52", line: "#8f5f3b" },
  teraso: { label: "Teraso", base: "#e5ded3", line: "#b8ad9c" },
  tikar: { label: "Tikar pandan", base: "#d8c08e", line: "#b69a62" },
  beton: { label: "Beton", base: "#a9a7a3", line: "#8e8c88" },
  ubin: { label: "Ubin kunci", base: "#c9b79c", line: "#7e5f45" },
} as const;
export type FloorId = keyof typeof FLOORS;

export const VIEWS = {
  kota: "Atap kota",
  sawah: "Sawah",
  pantai: "Pantai",
  gunung: "Gunung",
  hujan: "Hujan",
} as const;
export type ViewId = keyof typeof VIEWS;

export const LIGHTS = { auto: "Ikuti jam", pagi: "Pagi", siang: "Siang", senja: "Senja", malam: "Malam" } as const;
export type LightId = keyof typeof LIGHTS;
export type TimeOfDay = Exclude<LightId, "auto">;

export const FRAMES = {
  kayu: { label: "Kayu", color: "#7a5332", mat: "#f5efe4" },
  emas: { label: "Emas", color: "#c79a3b", mat: "#fbf6ea" },
  hitam: { label: "Hitam tipis", color: "#1c1b22", mat: "#ffffff" },
  putih: { label: "Putih", color: "#f4f2ee", mat: "#ffffff" },
} as const;
export type FrameId = keyof typeof FRAMES;

export const DECOR = {
  tanaman: "Tanaman monstera",
  kucing: "Kucing oren",
  "lampu-gantung": "Lampu gantung",
  "lampu-tumblr": "Lampu tumblr",
  "rak-buku": "Rak buku",
  karpet: "Karpet bulat",
  neon: "Papan neon",
  poster: "Poster Sidik Jari",
} as const;
export type DecorId = keyof typeof DECOR;

export const HAIRS = ["pendek", "panjang", "keriting", "kuncir", "hijab", "botak"] as const;
export type Hair = (typeof HAIRS)[number];
export const HAIR_LABEL: Record<Hair, string> = { pendek: "Pendek", panjang: "Panjang", keriting: "Keriting", kuncir: "Kuncir", hijab: "Hijab", botak: "Plontos" };

export const SKINS = ["#f3d3b5", "#e0b28c", "#c68d63", "#9c6a45", "#6f4a30"] as const;

export const ACCESSORIES = { tanpa: "Tanpa", headphone: "Headphone", kacamata: "Kacamata", topi: "Topi kupluk" } as const;
export type Accessory = keyof typeof ACCESSORIES;

/** Meja kerja menyesuaikan craft utama. */
export type DeskKind = "gambar" | "musik" | "kode" | "tulis" | "foto" | "rancang";

export function deskFor(craft: Craft | undefined): DeskKind {
  switch (craft) {
    case "ilustrasi":
    case "komik":
    case "kriya":
      return "gambar";
    case "musik":
    case "performa":
      return "musik";
    case "tech":
    case "game":
      return "kode";
    case "tulisan":
      return "tulis";
    case "foto":
    case "film":
      return "foto";
    default:
      return "rancang";
  }
}

export const DESK_LABEL: Record<DeskKind, string> = {
  gambar: "Meja gambar",
  musik: "Meja produksi",
  kode: "Dua monitor",
  tulis: "Mesin tik",
  foto: "Meja sunting",
  rancang: "Meja rancang",
};

export interface Penghuni {
  kulit: number;
  rambut: Hair;
  warnaRambut: string;
  /** hue baju 0–360 */
  baju: number;
  aksesori: Accessory;
}

export interface RumahConfig {
  dinding: WallId;
  lantai: FloorId;
  jendela: ViewId;
  cahaya: LightId;
  bingkai: FrameId;
  meja: DeskKind;
  dekor: DecorId[];
  /** karya di dinding galeri, maks 6 */
  galeri: string[];
  /** tulisan papan neon / papan nama */
  motto: string;
  penghuni: Penghuni;
  /** urutan & ruangan yang ditampilkan */
  ruangan: RoomId[];
  /** di mana pemilik terlihat saat sedang online */
  posisi: "meja" | "sofa";
}

export const MAX_GALERI = 6;
const HAIR_COLORS = ["#1e1a1a", "#3b2a20", "#5a3a22", "#7a4b2a", "#2a2238"];
const WALL_BY_CRAFT: Partial<Record<Craft, WallId>> = { musik: "terakota", tech: "malam", game: "malam", tulisan: "krem", foto: "langit", kriya: "kayu", arsitektur: "sage", "3d": "lavender", ilustrasi: "lavender", desain: "sage", film: "bata" };

/** Tatanan bawaan: ditarik dari craft, kota, dan warna kreator. Deterministik di server & klien. */
export function defaultRumah(c: Creator, karyaIds: string[]): RumahConfig {
  const h = hashString(c.handle);
  const pick = <T,>(list: readonly T[], salt: number) => list[(h >>> salt) % list.length];
  const decorPool: DecorId[] = ["tanaman", "kucing", "lampu-gantung", "lampu-tumblr", "rak-buku", "karpet", "neon", "poster"];
  const dekor = decorPool.filter((_, i) => ((h >>> i) & 3) !== 0 || i === 0);
  return {
    dinding: WALL_BY_CRAFT[c.crafts[0]] ?? pick(Object.keys(WALLS) as WallId[], 3),
    lantai: pick(Object.keys(FLOORS) as FloorId[], 5),
    jendela: c.city === "Bandung" || c.city === "Malang" ? "gunung" : c.city === "Makassar" || c.city === "Denpasar" ? "pantai" : pick(Object.keys(VIEWS) as ViewId[], 7),
    cahaya: "auto",
    bingkai: pick(Object.keys(FRAMES) as FrameId[], 9),
    meja: deskFor(c.crafts[0]),
    dekor,
    galeri: karyaIds.slice(0, MAX_GALERI),
    motto: c.statuses.includes("buka-komisi") ? "buka komisi" : c.signal.minggu >= 10 ? `${c.signal.minggu} minggu berkarya` : "lagi berkarya",
    penghuni: {
      kulit: (h >>> 11) % SKINS.length,
      rambut: pick(HAIRS, 13),
      warnaRambut: pick(HAIR_COLORS, 15),
      baju: c.hue,
      aksesori: c.crafts.includes("musik") ? "headphone" : pick(Object.keys(ACCESSORIES) as Accessory[], 17),
    },
    ruangan: ROOMS.map((r) => r.id),
    posisi: "meja",
  };
}

/** Jam lokal → suasana cahaya. */
export function timeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 10) return "pagi";
  if (hour >= 10 && hour < 16) return "siang";
  if (hour >= 16 && hour < 19) return "senja";
  return "malam";
}
