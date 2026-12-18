import { ruang as allRuang } from "@/lib/data/community";
import { creators } from "@/lib/data/creators";
import { karya, karyaBy } from "@/lib/data/karya";
import type { Ruang } from "@/lib/core/types";
import { seedGalaxies, type GalaxySeed } from "./catalog";
import { LIMITS, type Asteroid, type AsteroidData, type GalaxyData, type GalaxyMeta, type PlanetData, type PlanetLook } from "./types";

/**
 * Planet & asteroid showcase (katalog galaksinya di catalog.ts). Di produksi
 * komunitas mendirikan planetnya sendiri (tabel `planets`); `pnpm db:seed`
 * menyuntikkan data di bawah ini sebagai titik awal.
 */

export { seedGalaxies };

const look = (style: PlanetLook["style"], colors: PlanetLook["colors"], atmo: string, ring: PlanetLook["ring"] = "none"): PlanetLook => ({ style, colors, atmo, ring });

/** [galaksi, ruang, nama planet, kalimat, tampilan] */
const PLANETS: [string, string, string, string, PlanetLook][] = [
  ["nusantara-futura", "kriya-nusantara", "Kawung Prima", "Batik tulis, tenun, dan anyaman yang diajak ke abad berikutnya.", look(0, ["#2a1a10", "#c98a3a", "#ffe0a0"], "#ffbe6b", "debu")],
  ["nusantara-futura", "game-dev-nusantara", "Garuda Tujuh", "Game dari cerita rakyat, dibangun dengan mesin modern.", look(5, ["#0a1030", "#2fb3a6", "#c8fff4"], "#4fe6d2", "listrik")],
  ["nusantara-futura", "arsitek-muda", "Rumah Panggung 2080", "Arsitektur tropis untuk kota yang makin panas.", look(2, ["#0d2b2a", "#3f8a6a", "#e9d38a"], "#a8f0c0")],
  ["kamar-hangat", "lofi-jogja", "Kaset Senja", "Beat santai dari kamar kos, direkam setelah tengah malam.", look(0, ["#2a1240", "#e58a4e", "#ffd49a"], "#ff9f6b", "debu")],
  ["kamar-hangat", "rumah-penulis", "Halaman Teh", "Cerpen dan puisi yang dibaca pelan, ditemani teh.", look(3, ["#f3c9a8", "#f7e6c4", "#fff6dc"], "#ffd7b0", "pita")],
  ["kamar-hangat", "ilustrasi-karakter", "Selimut Garis", "Karakter-karakter yang kelihatan lelah tapi tetap pulang.", look(2, ["#3b2418", "#b8734a", "#ffe1b8"], "#ffc08a")],
  ["kilau-y2k", "komik-lokal", "Stiker Planet", "Komik warna permen, panel berkilau, dan humor warnet.", look(3, ["#ff9cc6", "#9ff0dc", "#fff0a8"], "#ffc6e6", "pita")],
  ["kilau-y2k", "street-semarang", "Neon Simpang Lima", "Foto jalanan malam, lampu kota, dan flash kamera saku.", look(1, ["#0b0b22", "#ff4fb8", "#4fe6ff"], "#ff5fc8")],
  ["kilau-y2k", "desain-produk", "Krom 2000", "Antarmuka mengilap, ikon tebal, nostalgia ponsel lipat.", look(4, ["#8a9ac8", "#eef2ff", "#ff9cf0"], "#c8d4ff", "listrik")],
  ["solarpunk", "arsitek-muda", "Atap Hijau", "Maket kampung bertenaga surya dan kota yang bisa dimakan.", look(2, ["#0d3b3a", "#4f9a52", "#f4ff9a"], "#c8ff8d")],
  ["solarpunk", "dev-lokal", "Panel Desa", "Aplikasi kecil yang membantu warung, sawah, dan bank sampah.", look(1, ["#0c2418", "#7bd66a", "#ffe46b"], "#9dff8a")],
  ["solarpunk", "desain-produk", "Daur Biru", "Produk yang dirancang untuk diperbaiki, bukan dibuang.", look(3, ["#9fe3c8", "#e6fbd8", "#fff3a8"], "#bff5d8", "pita")],
  ["dreamcore", "rumah-penulis", "Lorong Jam Enam", "Tulisan tentang tempat yang terasa pernah didatangi dalam mimpi.", look(4, ["#5f86c0", "#e8f4ff", "#ffd6f4"], "#c8dcff")],
  ["dreamcore", "ilustrasi-karakter", "Kamar Mimpi", "Ilustrasi pastel yang sedikit ganjil.", look(3, ["#c7b6ff", "#ffe0f5", "#d8f6ff"], "#e3d1ff", "pita")],
  ["dreamcore", "lofi-jogja", "Gema Kosong", "Ambient untuk koridor kosong dan stasiun yang sudah tutup.", look(4, ["#3a3f70", "#b8c6ff", "#f0e0ff"], "#a8b8ff", "debu")],
  ["buatan-tangan", "kriya-nusantara", "Tanah Liat", "Gerabah, batik, dan sidik jari yang tertinggal di karya.", look(0, ["#3a2414", "#b8643a", "#ffd0a0"], "#e89a6b")],
  ["buatan-tangan", "komik-lokal", "Fotokopi Zine", "Komik dan zine yang dicetak, dilipat, dan dijepret sendiri.", look(4, ["#5a5048", "#efe4d2", "#ff8a6b"], "#f3e0c8")],
  ["buatan-tangan", "ilustrasi-karakter", "Bekas Hapusan", "Sketsa yang tidak disembunyikan prosesnya.", look(2, ["#2f2a24", "#8f8270", "#f6ecd8"], "#e8dcc4")],
];

const findRuang = (slug: string) => allRuang.find((r) => r.slug === slug);

/** Anggota seed sebuah Ruang: host, pemilik karya di Ruang itu, dan kreator se-craft. */
export function seedMembers(r: Ruang): Asteroid[] {
  const owners = new Set(karya.filter((k) => k.ruang === r.slug).map((k) => k.owner));
  const crafty = creators.filter((c) => c.crafts.some((cr) => r.crafts.includes(cr))).map((c) => c.handle);
  const handles = [...new Set([...r.hosts, ...owners, ...crafty])].filter((h) => creators.some((c) => c.handle === h)).slice(0, 18);
  return handles.map((h) => ({
    handle: h,
    role: r.hosts.includes(h) ? "host" : "anggota",
    karya: [...karyaBy(h)]
      .sort((a, b) => Number(b.ruang === r.slug) - Number(a.ruang === r.slug) || a.hoursAgo - b.hoursAgo)
      .slice(0, LIMITS.asteroidKarya)
      .map((k) => k.id),
  }));
}

/** Karya pilihan seed: karya yang diunggah ke Ruang itu dulu, lalu karya se-craft. */
function seedShowcase(r: Ruang, galaxy: GalaxySeed) {
  const score = (k: (typeof karya)[number]) => Object.entries(galaxy.rasa).reduce((s, [d, w]) => s + (k.rasa[d as keyof typeof k.rasa] ?? 0) * (w ?? 0), 0);
  return karya
    .filter((k) => k.ruang === r.slug || r.crafts.includes(k.craft))
    .sort((a, b) => Number(b.ruang === r.slug) - Number(a.ruang === r.slug) || score(b) - score(a))
    .slice(0, 6)
    .map((k) => k.id);
}

/** id planet seed: stabil dan sesuai pola `p_` + 12 base32 (sama dengan database). */
export function seedPlanetId(galaxy: string, ruang: string) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  let h = 2166136261;
  let out = "";
  for (let i = 0; i < 12; i++) {
    for (const c of `${galaxy}/${ruang}/${i}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    out += alphabet[h & 31];
  }
  return `p_${out}`;
}

export const seedPlanets: PlanetData[] = seedGalaxies.flatMap((g) =>
  PLANETS.filter(([gs]) => gs === g.slug).map(([, rs, name, line, lk], slot) => {
    const r = findRuang(rs)!;
    return {
      id: seedPlanetId(g.slug, rs),
      galaxy: g.slug,
      ruang: rs,
      ruangName: r.name,
      name,
      line,
      look: lk,
      slot,
      status: "live" as const,
      members: r.members,
      asteroids: seedMembers(r).length,
      showcase: seedShowcase(r, g),
    };
  }),
);

const meta = (g: GalaxySeed): GalaxyMeta => {
  const planets = seedPlanets.filter((p) => p.galaxy === g.slug);
  return { ...g, planetCount: planets.length, communities: planets.map((p) => p.ruangName) };
};

export const seedGalaxyList = (): GalaxyMeta[] => seedGalaxies.filter((g) => g.status === "live").map(meta);

export function seedGalaxy(slug: string): GalaxyData | null {
  const g = seedGalaxies.find((x) => x.slug === slug && x.status !== "draft");
  return g ? { galaxy: meta(g), planets: seedPlanets.filter((p) => p.galaxy === slug), karya: [] } : null;
}

export function seedAsteroids(planetId: string): AsteroidData | null {
  const p = seedPlanets.find((x) => x.id === planetId);
  const r = p && findRuang(p.ruang);
  if (!p || !r) return null;
  const asteroids = seedMembers(r);
  return { planet: p.id, asteroids, total: asteroids.length, karya: [], creators: [] };
}

export const seedPlanetsOfRuang = (slug: string) => seedPlanets.filter((p) => p.ruang === slug);
