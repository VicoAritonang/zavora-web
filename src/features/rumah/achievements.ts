import { THEMES, type Tier } from "@/features/trends/themes";
import { crews, jams } from "@/lib/data/community";
import { awardsOf, leaderboard, type AwardId } from "@/lib/core/trends";
import type { Creator, TrendVibe } from "@/lib/core/types";

/**
 * Isi Rak Prestasi. Piala datang dari Trend yang sudah selesai (klasemen yang
 * sama dengan halaman Trend), medali dari Signal. Yang belum diraih tetap
 * tampil sebagai siluet, supaya rak terasa sebagai perjalanan, bukan pamer.
 */

export interface TrophyItem {
  id: string;
  vibe: TrendVibe;
  tier: Tier;
  accent: string;
  label: string;
  sub: string;
  href: string;
  locked: boolean;
}

export interface Medal {
  id: string;
  label: string;
  sub: string;
  tier: Tier | null;
  glyph: string;
}

const AWARD_TIER: Record<AwardId, Tier> = { "juara-1": "emas", "juara-2": "perak", "juara-3": "perunggu", "pilihan-komunitas": "emas", "paling-memikat": "perak" };
const AWARD_NAME: Record<AwardId, string> = { "juara-1": "Juara 1", "juara-2": "Juara 2", "juara-3": "Juara 3", "pilihan-komunitas": "Pilihan Komunitas", "paling-memikat": "Paling Memikat" };

const cache = new Map<string, TrophyItem[]>();

export function trophiesOf(handle: string): TrophyItem[] {
  const hit = cache.get(handle);
  if (hit) return hit;
  const out: TrophyItem[] = [];
  for (const jam of jams.filter((j) => j.status === "selesai")) {
    const theme = THEMES[jam.vibe];
    const rows = leaderboard(jam);
    let won = false;
    for (const [karyaId, list] of awardsOf(rows)) {
      const row = rows.find((r) => r.karya.id === karyaId);
      if (row?.karya.owner !== handle) continue;
      for (const a of list) {
        won = true;
        out.push({ id: `${jam.slug}-${a}`, vibe: jam.vibe, tier: AWARD_TIER[a], accent: theme.skins[0].accent, label: `${theme.trophy} · ${AWARD_NAME[a]}`, sub: `Trend #${jam.number} ${jam.theme} · ${row.karya.title}`, href: `/jam/${jam.slug}`, locked: false });
      }
    }
    if (!won) out.push({ id: `${jam.slug}-kosong`, vibe: jam.vibe, tier: "emas", accent: theme.skins[0].accent, label: theme.trophy, sub: `Trend #${jam.number} ${jam.theme} · belum diraih`, href: `/jam/${jam.slug}`, locked: true });
  }
  // yang diraih dulu, lalu yang belum
  out.sort((a, b) => Number(a.locked) - Number(b.locked));
  cache.set(handle, out);
  return out;
}

const step = (n: number, [b, s, g]: [number, number, number]): Tier | null => (n >= g ? "emas" : n >= s ? "perak" : n >= b ? "perunggu" : null);

export function medalsOf(c: Creator): Medal[] {
  const released = crews.filter((cr) => cr.status === "Rilis" && cr.roles.some((r) => r.filledBy === c.handle)).length;
  return [
    { id: "streak", label: "Api Berkarya", sub: `${c.signal.minggu} minggu berturut`, tier: step(c.signal.minggu, [4, 12, 26]), glyph: "✦" },
    { id: "kritik", label: "Pengkritik Berguna", sub: `${c.signal.kritikBerguna} kritik ditandai berguna`, tier: step(c.signal.kritikBerguna, [10, 40, 100]), glyph: "✎" },
    { id: "rilis", label: "Perilis", sub: `${c.signal.proyekRilis} proyek rilis`, tier: step(c.signal.proyekRilis, [1, 3, 8]), glyph: "◆" },
    { id: "trend", label: "Peserta Trend", sub: c.signal.jam ? `${c.signal.jam} kali ikut Trend` : "belum ikut Trend", tier: step(c.signal.jam ?? 0, [1, 5, 12]), glyph: "☂" },
    { id: "mentor", label: "Mentor", sub: c.signal.mengajar ? `mengajar ${c.signal.mengajar} orang` : "belum mengajar", tier: step(c.signal.mengajar ?? 0, [1, 10, 30]), glyph: "☀" },
    { id: "host", label: "Juru Kunci Ruang", sub: c.signal.host ? `Host ${c.signal.host}` : "belum menjadi host", tier: c.signal.host ? "emas" : null, glyph: "⌂" },
    { id: "crew", label: "Rilis Bersama", sub: released ? `${released} proyek Crew rilis` : "belum rilis bersama Crew", tier: step(released, [1, 2, 4]), glyph: "⚑" },
    { id: "langkah", label: "Langkah Pertama", sub: `bergabung ${c.joined}`, tier: "perunggu", glyph: "❀" },
  ];
}
