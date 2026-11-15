import { jams as allJams } from "@/lib/data/community";
import { karya as allKarya } from "@/lib/data/karya";
import { hashString, rng } from "@/lib/utils";
import { cosine } from "./rasa";
export { MONTHS } from "./labels";
import { RASA_DIMS, type Jam, type Karya, type RasaVector, type TrendVibe } from "./types";

/**
 * Trends bulanan: siapa yang masuk Trend mana, dan bagaimana pemenangnya
 * ditentukan. Penilaian sengaja bisa dijelaskan dalam satu kalimat:
 *
 *   Skor = 55% Suka + 45% Daya Tarik, masing-masing dibandingkan entri teratas.
 *
 * Daya Tarik = simpan ×4 + bagikan ×6 + kunjungan ÷20. Simpan dan bagikan
 * diberi bobot besar karena menunjukkan orang ingin kembali, bukan sekadar lewat.
 * Di produksi angkanya datang dari tabel `trend_stats` (realtime); di sini
 * diturunkan secara deterministik dari karya showcase.
 */

const WEIGHT_LIKES = 0.55;
const WEIGHT_ATTRACTION = 0.45;

/** Arah rasa dan tag tiap suasana: karya showcase masuk ke Trend yang paling cocok. */
const VIBE_MATCH: Record<TrendVibe, { tags: string[]; rasa: Partial<RasaVector> }> = {
  hujan: { tags: ["hujan"], rasa: { melankolis: 1, sunyi: 0.8, lembut: 0.6, tenang: 0.4 } },
  seram: { tags: ["horor"], rasa: { tegang: 1, riuh: 0.5, ceria: 0.4, urban: 0.4 } },
  gugur: { tags: ["senja"], rasa: { nostalgia: 1, hangat: 0.8, melankolis: 0.6, organik: 0.5 } },
  merdeka: { tags: ["pasar", "warung", "umkm"], rasa: { ceria: 1, riuh: 0.7, hangat: 0.6, urban: 0.4 } },
  salju: { tags: [], rasa: { sunyi: 1, tenang: 0.8, lembut: 0.6 } },
  "kembang-api": { tags: [], rasa: { ceria: 1, riuh: 0.8, futuristik: 0.6 } },
};

function vibeVector(v: TrendVibe): RasaVector {
  const out = {} as RasaVector;
  for (const d of RASA_DIMS) out[d] = VIBE_MATCH[v].rasa[d] ?? 0;
  return out;
}

/**
 * Setiap karya masuk paling banyak satu Trend: tautan eksplisit dulu, lalu tag,
 * lalu rasa terdekat. Trend yang belum dibuka tidak punya entri.
 */
export function assignEntries(jams: Jam[], pool: Karya[]): Map<string, Karya[]> {
  const open = jams.filter((j) => j.status !== "segera");
  const out = new Map<string, Karya[]>(jams.map((j) => [j.slug, []]));
  const vectors = new Map(open.map((j) => [j.slug, vibeVector(j.vibe)]));
  for (const k of pool) {
    const target =
      open.find((j) => j.slug === k.jam) ??
      open.find((j) => VIBE_MATCH[j.vibe].tags.some((t) => k.tags.includes(t))) ??
      open.reduce<{ j: Jam | null; s: number }>((best, j) => {
        const s = cosine(k.rasa, vectors.get(j.slug)!);
        return s > best.s ? { j, s } : best;
      }, { j: null, s: -1 }).j;
    if (target) out.get(target.slug)!.push(k);
  }
  return out;
}

export interface EntryStats {
  likes: number;
  views: number;
  saves: number;
  shares: number;
}

/** Angka dasar per entri: stabil di server & klien, berbeda tiap Trend. */
export function baseStats(jam: Jam, k: Karya): EntryStats {
  const r = rng(hashString(`${jam.slug}:${k.id}`));
  const likes = Math.round(k.appreciations * (0.55 + r() * 0.9) + 8);
  return {
    likes,
    views: Math.round(likes * (7 + r() * 9)),
    saves: Math.round(likes * (0.06 + r() * 0.2)),
    shares: Math.round(likes * (0.02 + r() * 0.08)),
  };
}

export const attractionOf = (s: EntryStats) => Math.round(s.saves * 4 + s.shares * 6 + s.views / 20);

export interface Ranked {
  karya: Karya;
  stats: EntryStats;
  attraction: number;
  /** 0–1000 */
  score: number;
  /** porsi skor dari suka (sisanya dari daya tarik) */
  likeShare: number;
  rank: number;
}

export function rank(rows: { karya: Karya; stats: EntryStats }[]): Ranked[] {
  if (!rows.length) return [];
  const withAttr = rows.map((r) => ({ ...r, attraction: attractionOf(r.stats) }));
  const maxLikes = Math.max(1, ...withAttr.map((r) => r.stats.likes));
  const maxAttr = Math.max(1, ...withAttr.map((r) => r.attraction));
  return withAttr
    .map((r) => {
      const l = (WEIGHT_LIKES * r.stats.likes) / maxLikes;
      const a = (WEIGHT_ATTRACTION * r.attraction) / maxAttr;
      return { ...r, score: Math.round((l + a) * 1000), likeShare: l / (l + a || 1), rank: 0 };
    })
    .sort((a, b) => b.score - a.score || b.stats.likes - a.stats.likes || a.karya.id.localeCompare(b.karya.id))
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

export type AwardId = "juara-1" | "juara-2" | "juara-3" | "pilihan-komunitas" | "paling-memikat";

/** Piala untuk 3 besar, ditambah dua penghargaan khusus: suka terbanyak dan daya tarik tertinggi. */
export function awardsOf(ranked: Ranked[]): Map<string, AwardId[]> {
  const out = new Map<string, AwardId[]>();
  const add = (id: string, a: AwardId) => out.set(id, [...(out.get(id) ?? []), a]);
  ranked.slice(0, 3).forEach((r, i) => add(r.karya.id, `juara-${i + 1}` as AwardId));
  if (ranked.length > 3) {
    const byLikes = [...ranked].sort((a, b) => b.stats.likes - a.stats.likes)[0];
    const byAttr = [...ranked].sort((a, b) => b.attraction - a.attraction)[0];
    add(byLikes.karya.id, "pilihan-komunitas");
    add(byAttr.karya.id, "paling-memikat");
  }
  return out;
}

let cache: Map<string, Karya[]> | null = null;

/** Entri showcase satu Trend (dari seluruh karya). */
export function trendEntries(slug: string): Karya[] {
  cache ??= assignEntries(allJams, allKarya);
  return cache.get(slug) ?? [];
}

/** Klasemen dengan tambahan suka/simpan dari penonton (mis. suka milikmu, atau denyut live). */
export function leaderboard(jam: Jam, extra?: (k: Karya) => Partial<EntryStats>): Ranked[] {
  return rank(
    trendEntries(jam.slug).map((k) => {
      const s = baseStats(jam, k);
      const e = extra?.(k);
      return { karya: k, stats: e ? { likes: s.likes + (e.likes ?? 0), views: s.views + (e.views ?? 0), saves: s.saves + (e.saves ?? 0), shares: s.shares + (e.shares ?? 0) } : s };
    }),
  );
}

/** Trend urut kalender (lama → baru). */
export const byCalendar = (jams: Jam[]) => [...jams].sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
