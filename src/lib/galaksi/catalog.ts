import type { RasaDim } from "@/lib/core/types";
import type { GalaxyMeta } from "./types";

/**
 * Katalog galaksi (tanpa data karya, jadi ringan untuk Zavai & pengaturan).
 * Di produksi tim kreatif menulis tabel `galaxies`; `pnpm db:seed`
 * menyuntikkan daftar ini sebagai titik awal.
 *
 * Tema mengikuti arus kreatif yang sedang ramai di kalangan kreator
 * Indonesia akhir 2026. Tim kreatif bebas mengganti, menutup (archived),
 * atau menyiapkan galaksi baru (draft) tanpa menyentuh galaksi lain.
 */

export type GalaxySeed = Omit<GalaxyMeta, "planetCount" | "communities">;

export const seedGalaxies: GalaxySeed[] = [
  {
    slug: "nusantara-futura",
    name: "Nusantara Futura",
    tagline: "Tradisi yang diajak ke masa depan",
    description: "Batik yang jadi sirkuit, gamelan yang jadi synth, rumah adat di kota tahun 2080. Untuk komunitas yang membawa akar ke tempat yang belum pernah didatangi.",
    theme: "nusantara-futura",
    rasa: { futuristik: 1, nostalgia: 0.6, organik: 0.4 },
    status: "live",
    maxPlanets: 24,
  },
  {
    slug: "kamar-hangat",
    name: "Kamar Hangat",
    tagline: "Cozy, pelan, lampu kuning",
    description: "Slow living, lo-fi jam dua pagi, jurnal, teh, kucing di jendela. Galaksi untuk karya yang terasa seperti selimut.",
    theme: "kamar-hangat",
    rasa: { hangat: 1, tenang: 0.7, lembut: 0.5 },
    status: "live",
    maxPlanets: 24,
  },
  {
    slug: "kilau-y2k",
    name: "Kilau Y2K",
    tagline: "Krom, stiker, internet awal",
    description: "Estetika Y2K kembali: krom mengilap, warna permen, glitter, dan rasa nostalgia warnet. Riuh, ceria, dan tidak malu-malu.",
    theme: "kilau-y2k",
    rasa: { ceria: 1, nostalgia: 0.8, riuh: 0.6, urban: 0.3 },
    status: "live",
    maxPlanets: 24,
  },
  {
    slug: "solarpunk",
    name: "Solarpunk",
    tagline: "Masa depan yang hijau dan penuh harap",
    description: "Kota berkebun, panel surya di atap kampung, teknologi yang merawat bumi. Untuk komunitas yang membayangkan besok dengan optimis.",
    theme: "solarpunk",
    rasa: { organik: 1, futuristik: 0.5, ceria: 0.5 },
    status: "live",
    maxPlanets: 24,
  },
  {
    slug: "dreamcore",
    name: "Dreamcore",
    tagline: "Ruang liminal, mimpi yang setengah ingat",
    description: "Koridor kosong, langit pastel, lorong sekolah jam enam sore. Sunyi, lembut, sedikit ganjil, seperti mimpi yang tidak bisa diceritakan.",
    theme: "dreamcore",
    rasa: { sunyi: 1, lembut: 0.7, melankolis: 0.6 },
    status: "live",
    maxPlanets: 24,
  },
  {
    slug: "buatan-tangan",
    name: "Buatan Tangan",
    tagline: "Dibuat manusia, kelihatan prosesnya",
    description: "Sketsa dengan bekas hapusan, zine fotokopi, tanah liat, tinta yang luber. Galaksi untuk karya yang bangga terlihat dibuat tangan.",
    theme: "buatan-tangan",
    rasa: { organik: 0.9, hangat: 0.6, tenang: 0.4 },
    status: "live",
    maxPlanets: 24,
  },
];

/**
 * Galaksi yang paling cocok dengan sebuah suasana (dari Zavai atau `?mood=`):
 * slug galaksi apa adanya, kata dari namanya ("y2k", "solarpunk"), atau
 * dimensi Rasa dengan bobot terbesar.
 */
export function galaxyForMood(mood: string, list: Pick<GalaxyMeta, "slug" | "name" | "rasa">[] = seedGalaxies): string | null {
  const m = mood.trim().toLowerCase();
  if (!m) return null;
  const direct = list.find((g) => g.slug === m || g.slug.split("-").includes(m) || g.name.toLowerCase().includes(m));
  if (direct) return direct.slug;
  const best = [...list].sort((a, b) => (b.rasa[m as RasaDim] ?? 0) - (a.rasa[m as RasaDim] ?? 0))[0];
  return best && (best.rasa[m as RasaDim] ?? 0) > 0 ? best.slug : null;
}
