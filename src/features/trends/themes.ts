import type { TrendVibe } from "@/lib/core/types";

/**
 * Suasana tiap Trend bulanan: efek partikel, piala, dan beberapa "nuansa"
 * tampilan yang bisa dipilih penonton. Warna nuansa dipakai oleh hero,
 * animasi penyambut, efek, dan aksen klasemen.
 */

export type FxKind = "rain" | "bats" | "leaves" | "snow" | "confetti" | "fireworks";

export interface Skin {
  id: string;
  label: string;
  /** latar atas → bawah */
  bg: [string, string];
  accent: string;
  /** warna partikel */
  fx: string[];
}

export interface TrendTheme {
  vibe: TrendVibe;
  fx: FxKind;
  /** nama piala, mis. "Payung Emas" tanpa tingkat */
  trophy: string;
  /** kalimat sambutan */
  welcome: string;
  skins: Skin[];
  discussion: [string, string][];
}

export const THEMES: Record<TrendVibe, TrendTheme> = {
  hujan: {
    vibe: "hujan",
    fx: "rain",
    trophy: "Piala Payung",
    welcome: "Bawa payungmu. Bulan ini kita berkarya di bawah hujan.",
    skins: [
      { id: "badai-malam", label: "Badai Malam", bg: ["#050914", "#14244a"], accent: "#9cc2ff", fx: ["#a8c8ff", "#d8e6ff", "#6f8fd6"] },
      { id: "gerimis-senja", label: "Gerimis Senja", bg: ["#170e26", "#4a2748"], accent: "#f4b37a", fx: ["#f6c79a", "#e8a3c8", "#ffffff"] },
      { id: "hujan-pagi", label: "Hujan Pagi", bg: ["#1a2330", "#46607a"], accent: "#c6e6ff", fx: ["#e2f1ff", "#ffffff", "#9fc4e0"] },
    ],
    discussion: [
      ["nadia", "Ingat: hujan bukan cuma visual. Ada yang mau coba suara hujan di atap seng?"],
      ["dita", "Aku buka stem rekaman hujan Malioboro, bebas dipakai untuk Trend ini."],
      ["laras", "Ada yang mau kolaborasi cerpen × ilustrasi? Kategori lintas disiplin dapat hadiah sendiri."],
    ],
  },
  seram: {
    vibe: "seram",
    fx: "bats",
    trophy: "Piala Labu",
    welcome: "Lampunya sudah dimatikan. Selamat datang di Malam Seram.",
    skins: [
      { id: "labu", label: "Labu Menyala", bg: ["#0a0403", "#2d1206"], accent: "#ff8b2b", fx: ["#ff8b2b", "#ffc15a", "#ff5a1f"] },
      { id: "kabut-ungu", label: "Kabut Ungu", bg: ["#09040f", "#2b1044"], accent: "#c88bff", fx: ["#c88bff", "#8a5cff", "#ffb3f0"] },
      { id: "arwah-hijau", label: "Arwah Hijau", bg: ["#020a06", "#0f2c1e"], accent: "#7dffb2", fx: ["#7dffb2", "#c6ffde", "#3fd18a"] },
    ],
    discussion: [
      ["bima", "Kos Angker versi game sudah bisa dimainkan. Kritik soal jump scare-nya ditunggu!"],
      ["raka", "Tips: horor paling kena justru yang terjadi di siang bolong."],
      ["intan", "Aku bikin sound pack suara pintu kos tua, CC-BY."],
    ],
  },
  gugur: {
    vibe: "gugur",
    fx: "leaves",
    trophy: "Piala Daun",
    welcome: "Sore jatuh lebih cepat bulan ini. Pungut daun yang paling merah.",
    skins: [
      { id: "ketapang", label: "Ketapang", bg: ["#170905", "#4b1d0c"], accent: "#ff9a4a", fx: ["#ff9a4a", "#e2552b", "#f6c35b", "#9b3a1a"] },
      { id: "teh-sore", label: "Teh Sore", bg: ["#160f07", "#463014"], accent: "#ebc47c", fx: ["#ebc47c", "#c98b3c", "#f4dfae", "#8a5a22"] },
      { id: "kabut-merah", label: "Kabut Merah", bg: ["#140608", "#3e1219"], accent: "#ff6f5e", fx: ["#ff6f5e", "#ff9f80", "#c23a3a", "#ffd0a8"] },
    ],
    discussion: [
      ["laras", "Musim gugur kita itu daun ketapang di halaman sekolah. Siapa yang ingat?"],
      ["arif.lensa", "Golden hour Oktober di Semarang paling pendek. Cepat-cepat."],
      ["dita", "Lofi untuk sore yang cepat habis, stem-nya kubagi."],
    ],
  },
  merdeka: {
    vibe: "merdeka",
    fx: "confetti",
    trophy: "Piala Obor",
    welcome: "Merdeka! Bulan ini ramai, hangat, dan sedikit konyol.",
    skins: [
      { id: "merah-putih", label: "Merah Putih", bg: ["#16040a", "#4f0b16"], accent: "#ff5363", fx: ["#ff3b4e", "#ffffff", "#ffd36b"] },
      { id: "panjat-pinang", label: "Panjat Pinang", bg: ["#170e05", "#45300e"], accent: "#ffcb4f", fx: ["#ffcb4f", "#ff7a3b", "#ffffff", "#ff3b4e"] },
      { id: "tirakatan", label: "Malam Tirakatan", bg: ["#0a0716", "#271a44"], accent: "#ffd9a0", fx: ["#ffd9a0", "#ff6b6b", "#ffffff"] },
    ],
    discussion: [
      ["sekar", "Lomba makan kerupuk versi kriya? Aku coba anyaman kerupuk."],
      ["fajar.3d", "Panjat pinang low-poly, ada yang mau bantu rigging?"],
      ["nadia", "Merdeka buatku: bisa menggambar tanpa takut jelek."],
    ],
  },
  salju: {
    vibe: "salju",
    fx: "snow",
    trophy: "Piala Manusia Salju",
    welcome: "Salju tidak pernah turun di sini. Jadi kita yang membuatnya.",
    skins: [
      { id: "malam-putih", label: "Malam Putih", bg: ["#06101d", "#18344f"], accent: "#d8eeff", fx: ["#ffffff", "#d8eeff", "#a9cdf0"] },
      { id: "aurora", label: "Aurora", bg: ["#031219", "#0c3140"], accent: "#80ffd8", fx: ["#ffffff", "#80ffd8", "#9ab8ff"] },
      { id: "cokelat-panas", label: "Cokelat Panas", bg: ["#140b08", "#3c2419"], accent: "#ffd2a8", fx: ["#ffffff", "#ffe6cc", "#ffd2a8"] },
    ],
    discussion: [
      ["laras", "Ide: cerpen tentang AC kantor yang terlalu dingin."],
      ["fajar.3d", "Siapa mau bikin diorama puncak Jayawijaya?"],
      ["dita", "Aku siapkan sampel lonceng & es serut buat musisi."],
    ],
  },
  "kembang-api": {
    vibe: "kembang-api",
    fx: "fireworks",
    trophy: "Piala Bintang",
    welcome: "Tiga, dua, satu. Selamat datang di tahun yang baru.",
    skins: [
      { id: "tengah-malam", label: "Tengah Malam", bg: ["#04030d", "#1b1342"], accent: "#ffd56b", fx: ["#ffd56b", "#ff7ab8", "#8fd3ff", "#ffffff"] },
      { id: "neon", label: "Neon", bg: ["#06020e", "#2c0a3c"], accent: "#ff6bd6", fx: ["#ff6bd6", "#6bf3ff", "#c06bff"] },
      { id: "emas", label: "Emas", bg: ["#0c0804", "#2f2109"], accent: "#ffe08a", fx: ["#ffe08a", "#fff2c8", "#ffb347"] },
    ],
    discussion: [
      ["raka", "Resolusiku: satu sketsa sehari. Siapa ikut?"],
      ["intan", "Hitung mundur 10 detik sebagai lagu, mungkin?"],
      ["bima", "Game satu layar tentang kembang api yang tidak mau meledak."],
    ],
  },
};

export const skinOf = (vibe: TrendVibe, id?: string) => THEMES[vibe].skins.find((s) => s.id === id) ?? THEMES[vibe].skins[0];

export const TIER_LABEL = { emas: "Emas", perak: "Perak", perunggu: "Perunggu" } as const;
export type Tier = keyof typeof TIER_LABEL;
