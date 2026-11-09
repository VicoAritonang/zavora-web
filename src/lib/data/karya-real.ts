import { RASA_DIMS, type AudioMeta, type Comment, type Karya, type MediaCredit, type RasaVector } from "@/lib/core/types";
import { hashString, rng } from "@/lib/utils";
import { realOverrides, realRows } from "./karya-real.data";
import type { RealOverride, RealRow } from "./karya-real-types";

/**
 * Karya uji dari media nyata (foto, lukisan, lagu, video, dan karya web).
 * Baris data dibuat ringkas karena modul ini ikut bundel klien.
 */

function decodeRasa(code: string): RasaVector {
  const v = {} as RasaVector;
  RASA_DIMS.forEach((d, i) => (v[d] = parseInt(code[i], 36) / 35));
  return v;
}

function parseCredit(raw: string): MediaCredit {
  const [author, license, source] = raw.split("|");
  return { author, license, source };
}

export function creditHref(c: MediaCredit) {
  if (c.source.startsWith("https://")) return c.source;
  return c.source === "threejs" ? "https://threejs.org/" : `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(c.source.replace(/ /g, "_"))}`;
}

const SCENE: Partial<Record<Karya["format"], Karya["art"]["scene"]>> = { situs: "bauhaus", gelombang: "dusk-field", layar: "sea", panggung: "dusk-field", lookbook: "kawung" };
const CAMERAS = [
  ["FUJIFILM X-T5", "35mm", "f/2", "1/250", 400],
  ["SONY A7 IV", "24-70mm", "f/4", "1/500", 200],
  ["NIKON Z6 II", "85mm", "f/1.8", "1/160", 800],
  ["CANON R6", "16-35mm", "f/8", "1/60", 100],
  ["LEICA Q2", "28mm", "f/2.8", "1/125", 640],
] as const;
const COMMENTS = [
  "Komposisinya bikin aku berhenti scroll.",
  "Boleh cerita prosesnya di Jejak?",
  "Rasanya seperti pulang.",
  "Cahayanya jujur banget.",
  "Ini layak dicetak besar.",
  "Aku simpan ke Rak, buat referensi minggu depan.",
  "Warna-warnanya tenang tapi tidak membosankan.",
];
const PEOPLE = ["raka", "dita", "laras", "tara", "bima", "sekar", "nadia", "galih"];
const TIMBRE: Record<string, AudioMeta["timbre"]> = { Ambient: "ambient", "Lo-fi": "lofi", Akustik: "acoustic", Folk: "acoustic", Synthwave: "synth" };

function expand([id, title, format, craft, sub, owner, hoursAgo, description, tags, rasa, palette, ratio, credit, extra]: RealRow): Karya {
  const seed = hashString(id);
  const r = rng(seed);
  const count = Math.floor(r() * 3);
  const comments: Comment[] = Array.from({ length: count }, (_, i) => ({ author: PEOPLE[(seed + i * 3) % PEOPLE.length], body: COMMENTS[(seed + i * 5) % COMMENTS.length], when: `${1 + Math.floor(r() * 9)} jam lalu` }));
  const k: Karya = {
    id,
    slug: id,
    title,
    format,
    craft,
    sub,
    owner,
    hoursAgo,
    description,
    tools: [],
    tags: tags.split(","),
    rasa: decodeRasa(rasa),
    palette: palette.split(",").map((c) => `#${c}`),
    art: { scene: SCENE[format] ?? "street", seed: seed % 9973, ratio },
    aiLabel: "none",
    appreciations: 40 + (seed % 420),
    critiques: [],
    comments,
    media: { img: true, small: format === "gelombang", credit: parseCredit(credit) },
  };
  if (format === "cetak") {
    const [camera, lens, aperture, shutter, iso] = CAMERAS[seed % CAMERAS.length];
    k.photo = { camera, lens, aperture, shutter, iso };
  }
  if (format === "lookbook") k.kriya = { origin: sub, technique: sub, duration: `${2 + (seed % 9)} minggu` };
  if (extra.v) {
    k.video = { duration: extra.d ?? "0:30", aspect: extra.a ?? "16:9", chapters: [0.25, 0.6] };
    k.media!.video = extra.v;
  }
  if (format === "gelombang") {
    k.audio = { src: extra.u, durationSec: extra.s ?? 120, bpm: extra.b ?? 90, key: extra.k ?? "C major", progression: seed % 4, timbre: TIMBRE[sub] ?? "ambient" };
  }
  if (format === "situs" && extra.u) k.site = { url: extra.u, host: new URL(extra.u).hostname.replace(/^www\./, ""), embed: extra.e === 1 };
  return k;
}

function applyImage(k: Karya, o: RealOverride) {
  k.media = { ...k.media, img: true, small: o.s === 1, credit: parseCredit(o.c) };
  k.palette = o.p.split(",").map((c) => `#${c}`);
  k.art = { ...k.art, ratio: k.format === "gelombang" ? k.art.ratio : o.r };
}

/** Karya seed + karya uji. Baris dengan id yang sudah ada memperbarui karya itu saja. */
export function withRealMedia(seed: Karya[]): Karya[] {
  const byId = new Map(seed.map((k) => [k.id, k]));
  for (const [id, o] of Object.entries(realOverrides)) {
    const k = byId.get(id);
    if (k) applyImage(k, o);
  }
  const extras: Karya[] = [];
  for (const row of realRows) {
    const fresh = expand(row);
    const existing = byId.get(row[0]);
    if (!existing) {
      extras.push(fresh);
      continue;
    }
    existing.media = fresh.media;
    existing.palette = fresh.palette;
    if (fresh.audio) existing.audio = { ...existing.audio!, src: fresh.audio.src, durationSec: fresh.audio.durationSec, stems: undefined };
    if (fresh.video) existing.video = { ...existing.video!, duration: fresh.video.duration };
  }
  return [...seed, ...extras];
}
