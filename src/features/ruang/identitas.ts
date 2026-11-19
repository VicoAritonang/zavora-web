import type { Ruang } from "@/lib/core/types";

/**
 * Identitas Ruang: setiap komunitas bebas memperlihatkan siapa dirinya.
 * Bendera, warna dan tekstur halaman, huruf, gaya sampul, motto, salam
 * penyambut, sebutan anggota, lagu tema, dan urutan blok halaman.
 */

export const SHAPES = { persegi: "Persegi", segitiga: "Segitiga", layang: "Ekor layang", panji: "Panji tegak", gelombang: "Ujung ombak" } as const;
export type Shape = keyof typeof SHAPES;

export const PATTERNS = { polos: "Polos", dua: "Dua warna", tiga: "Tiga garis", diagonal: "Diagonal", lingkar: "Lingkaran", kawung: "Kawung", chevron: "Chevron", kotak: "Kotak-kotak" } as const;
export type Pattern = keyof typeof PATTERNS;

export const EMBLEMS = {
  bintang: "Bintang",
  bulan: "Bulan",
  gunung: "Gunung",
  ombak: "Ombak",
  kuas: "Kuas",
  pena: "Pena",
  nada: "Nada",
  kaset: "Kaset",
  stik: "Stik game",
  kamera: "Kamera",
  gedung: "Gedung",
  kawung: "Kawung",
  daun: "Daun",
  api: "Api",
  mata: "Mata",
  zavora: "Simbol Zavora",
} as const;
export type Emblem = keyof typeof EMBLEMS;

export const BACKDROPS = { polos: "Polos", titik: "Titik", garis: "Kertas bergaris", kotak: "Kotak cetak biru", ombak: "Ombak", kawung: "Kawung" } as const;
export type Backdrop = keyof typeof BACKDROPS;

export const FONTS = { serif: "Serif hangat", sans: "Sans bersih", mono: "Mesin tik", tegas: "Tebal tegas" } as const;
export type FontId = keyof typeof FONTS;

export const COVERS = { panggung: "Panggung", papan: "Papan gabus", zine: "Zine kolase", neon: "Neon malam" } as const;
export type Cover = keyof typeof COVERS;

export const BLOCKS = { manifesto: "Manifesto", sorotan: "Karya sorotan", lagu: "Lagu tema", warga: "Dinding warga" } as const;
export type Block = keyof typeof BLOCKS;

export interface Bendera {
  bentuk: Shape;
  pola: Pattern;
  warna: [string, string, string];
  lambang: Emblem;
  warnaLambang: string;
}

export interface Identitas {
  bendera: Bendera;
  hue: number;
  latar: Backdrop;
  huruf: FontId;
  sampul: Cover;
  motto: string;
  salam: string;
  anggota: string;
  host: string;
  emoji: string;
  blok: Block[];
  sorotan?: string;
  lagu?: string;
}

export const ALL_BLOCKS = Object.keys(BLOCKS) as Block[];

const SEED: Record<string, Identitas> = {
  "ilustrasi-karakter": {
    bendera: { bentuk: "layang", pola: "diagonal", warna: ["#6b35ff", "#c9b8ff", "#ffd36b"], lambang: "kuas", warnaLambang: "#ffffff" },
    hue: 262,
    latar: "titik",
    huruf: "serif",
    sampul: "papan",
    motto: "Gambar orangnya, rasakan ceritanya.",
    salam: "Salam goresan!",
    anggota: "Penggores",
    host: "Juru Kunci",
    emoji: "✏️",
    blok: ["manifesto", "sorotan", "warga"],
    sorotan: "k-gadis-payung",
  },
  "lofi-jogja": {
    bendera: { bentuk: "panji", pola: "tiga", warna: ["#e0782f", "#f6d7a7", "#5a3417"], lambang: "kaset", warnaLambang: "#fff6e6" },
    hue: 24,
    latar: "ombak",
    huruf: "mono",
    sampul: "neon",
    motto: "Pelan-pelan saja, yang penting groove.",
    salam: "Sugeng rawuh, sedulur beat!",
    anggota: "Sedulur Beat",
    host: "Juragan Kaset",
    emoji: "📼",
    blok: ["lagu", "manifesto", "warga"],
    lagu: "m-senja-kaliurang",
  },
  "game-dev-nusantara": {
    bendera: { bentuk: "persegi", pola: "kotak", warna: ["#0fb5c9", "#14213d", "#ff4fa3"], lambang: "stik", warnaLambang: "#ffffff" },
    hue: 190,
    latar: "kotak",
    huruf: "tegas",
    sampul: "neon",
    motto: "Ship dulu, poles kemudian.",
    salam: "GG, dev baru! Respawn di sini.",
    anggota: "Player",
    host: "Game Master",
    emoji: "🎮",
    blok: ["manifesto", "warga", "sorotan"],
  },
  "rumah-penulis": {
    bendera: { bentuk: "gelombang", pola: "dua", warna: ["#8c2f45", "#f3e6d2", "#3b1620"], lambang: "pena", warnaLambang: "#d9a441" },
    hue: 345,
    latar: "garis",
    huruf: "serif",
    sampul: "zine",
    motto: "Satu kalimat jujur lebih kuat dari seribu kata indah.",
    salam: "Selamat datang di rumah. Lepas sepatu, mulai menulis.",
    anggota: "Penghuni",
    host: "Pemilik Rumah",
    emoji: "🖋️",
    blok: ["manifesto", "warga"],
  },
  "arsitek-muda": {
    bendera: { bentuk: "persegi", pola: "chevron", warna: ["#1f7a5a", "#e8f3ec", "#0f3d2d"], lambang: "gedung", warnaLambang: "#e8f3ec" },
    hue: 152,
    latar: "kotak",
    huruf: "tegas",
    sampul: "panggung",
    motto: "Rumah tropis dimulai dari bayangan.",
    salam: "Selamat datang di studio, calon arsitek!",
    anggota: "Juru Gambar",
    host: "Kepala Studio",
    emoji: "📐",
    blok: ["manifesto", "sorotan", "warga"],
  },
  "kriya-nusantara": {
    bendera: { bentuk: "segitiga", pola: "kawung", warna: ["#7a4a24", "#f1e2c4", "#2c3e6b"], lambang: "kawung", warnaLambang: "#f1e2c4" },
    hue: 28,
    latar: "kawung",
    huruf: "serif",
    sampul: "panggung",
    motto: "Tangan yang sabar tidak bisa dipercepat.",
    salam: "Monggo pinarak, perajin.",
    anggota: "Perajin",
    host: "Empu",
    emoji: "🧵",
    blok: ["manifesto", "sorotan", "warga"],
    lagu: "m-keroncong-pagi",
  },
};

/** hsl → hex, supaya warna bawaan bisa dibuka di pemilih warna. */
function hex(h: number, s: number, l: number) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const EMBLEM_BY_CRAFT: Record<string, Emblem> = { foto: "kamera", desain: "mata", komik: "bintang", tech: "api", musik: "nada", tulisan: "pena" };

/** Identitas bawaan: dari seed khusus, atau diturunkan dari warna dan craft Ruang. */
export function defaultIdentitas(r: Ruang): Identitas {
  const seed = SEED[r.slug];
  if (seed) return seed;
  const h = r.hue;
  return {
    bendera: { bentuk: "persegi", pola: "dua", warna: [hex(h, 65, 50), hex(h, 80, 92), hex((h + 40) % 360, 60, 35)], lambang: EMBLEM_BY_CRAFT[r.crafts[0]] ?? "zavora", warnaLambang: "#ffffff" },
    hue: h,
    latar: "polos",
    huruf: "sans",
    sampul: "panggung",
    motto: r.description,
    salam: `Selamat datang di ${r.name}!`,
    anggota: "Anggota",
    host: "Host",
    emoji: "✦",
    blok: ["manifesto", "warga"],
  };
}

/** Warna bendera untuk dipakai sebagai titik penanda (rail, kartu). */
export const flagDot = (b: Bendera) => b.warna[0];
