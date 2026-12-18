import type { Creator, Karya, RasaDim } from "@/lib/core/types";

/**
 * Multi-galaksi Zavora.
 *
 *   Galaksi   tema yang dikurasi tim kreatif (Nusantara Futura, Solarpunk, …).
 *   Planet    komunitas (Ruang) yang mendirikan planet di galaksi itu dan
 *             memamerkan karya pilihannya. Planet bersifat opsional.
 *   Asteroid  anggota Ruang yang memilih tampil, beserta karyanya.
 *
 * Tiap galaksi dimuat, dicache, dan dirender terpisah: satu rute, satu
 * modul tema, satu tag cache. Asteroid baru dimuat saat planetnya didekati.
 */

export const GALAXY_THEMES = ["nusantara-futura", "kamar-hangat", "kilau-y2k", "solarpunk", "dreamcore", "buatan-tangan"] as const;
export type GalaxyThemeId = (typeof GALAXY_THEMES)[number];

/** Enam gaya permukaan dari shader planet (features/galaksi/shaders.ts). */
export const PLANET_STYLES = [
  { id: 0, name: "Samudra senja", hint: "lautan berayun, lentera naik" },
  { id: 1, name: "Kota neon", hint: "lampu kota di sisi malam, berdenyut" },
  { id: 2, name: "Lumut bernapas", hint: "urat cahaya hijau, mengembang pelan" },
  { id: 3, name: "Gas permen", hint: "pita warna berputar" },
  { id: 4, name: "Kristal es", hint: "retakan bercahaya, aurora di kutub" },
  { id: 5, name: "Badai", hint: "awan berpusar, petir tanpa jadwal" },
] as const;
export type PlanetStyle = (typeof PLANET_STYLES)[number]["id"];

export const RINGS = { none: "Tanpa cincin", debu: "Debu lentera", pita: "Pita pastel", listrik: "Listrik" } as const;
export type RingKind = keyof typeof RINGS;

export interface PlanetLook {
  style: PlanetStyle;
  /** dasar, tengah, sorot/emisi */
  colors: [string, string, string];
  atmo: string;
  ring: RingKind;
}

export interface GalaxyMeta {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  theme: GalaxyThemeId;
  /** bobot Spektrum Rasa: Zavai memilih galaksi dari suasana yang diminta */
  rasa: Partial<Record<RasaDim, number>>;
  status: "draft" | "live" | "archived";
  maxPlanets: number;
  planetCount: number;
  /** nama beberapa komunitas, untuk kartu di /galaksi */
  communities: string[];
}

export interface PlanetData {
  id: string;
  galaxy: string;
  ruang: string;
  ruangName: string;
  name: string;
  line: string;
  look: PlanetLook;
  slot: number;
  status: "draft" | "live";
  members: number;
  /** anggota yang memilih tampil (asteroid) */
  asteroids: number;
  /** karya pilihan, urut */
  showcase: string[];
}

export interface GalaxyData {
  galaxy: GalaxyMeta;
  planets: PlanetData[];
  /** karya pilihan yang hanya ada di database (didaftarkan ke katalog klien) */
  karya: Karya[];
}

export interface Asteroid {
  handle: string;
  role: "host" | "anggota";
  /** karya terbaru yang tayang, maks 4 */
  karya: string[];
}

export interface AsteroidData {
  planet: string;
  asteroids: Asteroid[];
  /** total anggota yang tampil (bisa lebih dari yang dikirim) */
  total: number;
  karya: Karya[];
  creators: Creator[];
}

export const LIMITS = { showcase: 12, asteroids: 240, asteroidKarya: 4 } as const;
