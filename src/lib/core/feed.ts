import { karya } from "@/lib/data/karya";
import { crews, jams, learnRequests, peluang, sesi } from "@/lib/data/community";
import { cosine, sharedReasons } from "./rasa";
import type { Craft, FeedItem, Karya } from "./types";

/**
 * Feed "Untukmu" (plan/07 §5 + plan/15 §5.2).
 * Skor heuristik yang transparan, lalu re-ranking aturan ritme visual.
 */

const MEDIA_FORMATS = new Set(["gelombang", "layar", "panggung", "cartridge", "alas", "dunia"]);

function score(k: Karya, crafts: Craft[]) {
  const relevansi = crafts.length === 0 ? 0.5 : crafts.includes(k.craft) ? 1 : 0.15;
  const bermakna = Math.min(1, (k.critiques.length * 2 + k.comments.length) / 6);
  const pendatang = k.isFirst ? 1 : 0;
  const peluruhan = Math.exp(-k.hoursAgo / 72);
  const karyaNyata = k.media?.img ? 0.08 : 0;
  return (0.4 * relevansi + 0.2 * bermakna + 0.3 * pendatang + 0.1 + karyaNyata) * (0.4 + 0.6 * peluruhan);
}

function formatOf(item: FeedItem): string {
  if (item.kind === "karya" || item.kind === "tunas" || item.kind === "jejak") return item.karya.format;
  return item.kind;
}

const TALL_FORMATS = new Set(["kanvas", "lookbook", "panggung", "cetak", "buku"]);

function heightClass(item: FeedItem): "tall" | "short" {
  return TALL_FORMATS.has(formatOf(item)) ? "tall" : "short";
}

/** Re-ranking: tidak ada format sama berturut-turut, maks 1 media yang bisa diputar per 3 kartu. */
export function applyRhythm(items: FeedItem[]): FeedItem[] {
  const pool = [...items];
  const out: FeedItem[] = [];
  while (pool.length) {
    const prev = out[out.length - 1];
    const recent = out.slice(-2);
    const idx = pool.findIndex((it) => {
      if (prev && formatOf(prev) === formatOf(it)) return false;
      if (MEDIA_FORMATS.has(formatOf(it)) && recent.some((r) => MEDIA_FORMATS.has(formatOf(r)))) return false;
      if (prev && heightClass(prev) === "tall" && heightClass(it) === "tall" && pool.length > 3) return false;
      return true;
    });
    out.push(pool.splice(idx === -1 ? 0 : idx, 1)[0]);
  }
  return out;
}

const CROSSING_FORMATS = new Set(["kanvas", "gelombang", "halaman"]);

export function bestCrossing(pool: Karya[]) {
  const eligible = pool.filter((k) => CROSSING_FORMATS.has(k.format));
  let best: { a: Karya; b: Karya; s: number } | null = null;
  for (let i = 0; i < eligible.length; i++)
    for (let j = i + 1; j < eligible.length; j++) {
      const [a, b] = eligible[i].id < eligible[j].id ? [eligible[i], eligible[j]] : [eligible[j], eligible[i]];
      if (a.craft === b.craft || a.format === b.format) continue;
      const s = cosine(a.rasa, b.rasa);
      if (!best || s > best.s) best = { a, b, s };
    }
  return best;
}

let crossingCache: ReturnType<typeof bestCrossing> | undefined;
const feedCache = new Map<string, FeedItem[]>();

/** Data seed tidak berubah selama sesi, jadi satu kombinasi craft cukup disusun sekali. */
export function composeFeed(crafts: Craft[] = []): FeedItem[] {
  const key = crafts.join(",");
  let feed = feedCache.get(key);
  if (!feed) feedCache.set(key, (feed = buildFeed(crafts)));
  return feed;
}

const FEED_SIZE = 30;
const MAX_PER_FORMAT = 6;
const OPENER_FORMATS = new Set(["kanvas", "cetak", "lookbook", "layar", "situs"]);

/** Skor tertinggi lebih dulu, tapi setiap format dapat tempat: feed tidak boleh jadi galeri foto. */
function pickVaried(pool: Karya[], crafts: Craft[]): Karya[] {
  const scores = new Map(pool.map((k) => [k, score(k, crafts)]));
  const sorted = [...pool].sort((a, b) => scores.get(b)! - scores.get(a)!);
  const counts = new Map<string, number>();
  const picked = new Set<Karya>();
  const take = (k: Karya) => {
    picked.add(k);
    counts.set(k.format, (counts.get(k.format) ?? 0) + 1);
  };
  for (const k of sorted) if (!counts.has(k.format)) take(k);
  for (const k of sorted) {
    if (picked.size >= FEED_SIZE) break;
    if (!picked.has(k) && (counts.get(k.format) ?? 0) < MAX_PER_FORMAT) take(k);
  }
  return sorted.filter((k) => picked.has(k));
}

/**
 * Kartu pembuka tidak bergantung pada craft pengguna: sesi baru terbaca setelah
 * hidrasi, dan kartu teratas tidak boleh berganti di depan mata.
 */
let openerCache: Karya | undefined;
function opener() {
  if (!openerCache) {
    const visual = karya.filter((k) => k.media?.img && !k.isFirst && OPENER_FORMATS.has(k.format));
    openerCache = visual.reduce((best, k) => (score(k, []) > score(best, []) ? k : best));
  }
  return openerCache;
}

function buildFeed(crafts: Craft[]): FeedItem[] {
  const ranked = pickVaried(karya.filter((k) => k.format !== "panel" && k !== opener()), crafts);

  const items: FeedItem[] = ranked.map((k) =>
    k.isFirst ? { kind: "tunas", karya: k } : k.jejak && k.format === "cartridge" ? { kind: "jejak", karya: k } : { kind: "karya", karya: k },
  );

  const community: FeedItem[] = [
    { kind: "crew", crew: crews[0] },
    { kind: "jam", jam: jams[0] },
    { kind: "belajar", request: learnRequests[1] },
    { kind: "peluang", peluang: peluang[0] },
    { kind: "sesi", sesi: sesi[0] },
    {
      kind: "catatan",
      id: "c1",
      author: "nadia",
      ruang: "Ilustrasi Karakter",
      when: "1 j",
      body: "Pengingat lembut: kritik terbaik itu spesifik. \"Kurang hidup\" belum membantu. \"Bayangan di leher terlalu keras, jadi kepalanya terlihat melayang\" itu membantu.",
    },
    {
      kind: "rak",
      id: "rak-hujan",
      title: "Semua yang Basah",
      curator: "sari",
      followers: 214,
      karya: karya.filter((k) => k.tags.includes("hujan")).slice(0, 4),
    },
  ];

  const merged: FeedItem[] = [];
  items.forEach((it, i) => {
    merged.push(it);
    if (i % 2 === 1 && community.length) merged.push(community.shift()!);
  });
  merged.push(...community);

  const rhythm = applyRhythm(merged);
  rhythm.unshift({ kind: "karya", karya: opener() });

  if (crossingCache === undefined) crossingCache = bestCrossing(karya);
  const cross = crossingCache;
  if (cross) {
    rhythm.splice(4, 0, {
      kind: "persilangan",
      a: cross.a,
      b: cross.b,
      score: cross.s,
      alasan: sharedReasons(cross.a, cross.b),
    });
  }
  rhythm.push({ kind: "penutup" });
  return rhythm;
}
