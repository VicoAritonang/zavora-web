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
  return (0.4 * relevansi + 0.2 * bermakna + 0.3 * pendatang + 0.1) * (0.4 + 0.6 * peluruhan);
}

function formatOf(item: FeedItem): string {
  if (item.kind === "karya" || item.kind === "tunas" || item.kind === "jejak") return item.karya.format;
  return item.kind;
}

function heightClass(item: FeedItem): "tall" | "short" {
  const f = formatOf(item);
  return ["kanvas", "lookbook", "panggung", "cetak", "buku"].includes(f) ? "tall" : "short";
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

export function bestCrossing(pool: Karya[]) {
  let best: { a: Karya; b: Karya; s: number } | null = null;
  for (const a of pool)
    for (const b of pool) {
      if (a.id >= b.id || a.craft === b.craft || a.format === b.format) continue;
      if (!["kanvas", "gelombang", "halaman"].includes(a.format) || !["kanvas", "gelombang", "halaman"].includes(b.format)) continue;
      const s = cosine(a.rasa, b.rasa);
      if (!best || s > best.s) best = { a, b, s };
    }
  return best;
}

export function composeFeed(crafts: Craft[] = []): FeedItem[] {
  const ranked = [...karya].filter((k) => k.format !== "panel").sort((a, b) => score(b, crafts) - score(a, crafts));

  const items: FeedItem[] = ranked.slice(0, 18).map((k) =>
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

  const cross = bestCrossing(karya);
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
