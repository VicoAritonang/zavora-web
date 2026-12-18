import { after } from "next/server";
import { getObject, getText } from "@/lib/media/storage";
import { signMedia, verifyMedia } from "@/lib/media/sign";

/**
 * Penyaji media karya. Lapisan perlindungan (docs/PERLINDUNGAN-KONTEN.md):
 *  1. hanya kunci `pub/…` (turunan); original tidak pernah keluar
 *  2. tanda tangan HMAC berumur 1–2 jam; tautan yang disalin keluar mati sendiri
 *  3. Cross-Origin-Resource-Policy: same-site → browser menolak hotlink dari situs lain
 *  4. Sec-Fetch-Site lintas situs ditolak (bot/skrip yang meniru browser)
 *  5. X-Robots-Tag noai/noimageai + tdm-reservation: tidak untuk pelatihan AI
 *  6. Range untuk audio/video: diputar sebagai stream, bukan unduhan utuh
 *  7. Playlist HLS ditulis ulang: setiap segmen punya tanda tangannya sendiri
 *
 * Biaya: satu operasi R2 per permintaan, dan respons tanpa Range disimpan di
 * Cache API PoP dengan kunci TANPA tanda tangan (setelah tanda tangan dicek),
 * jadi tampilan berikutnya di lokasi yang sama tidak membaca R2 sama sekali.
 */

const PROTECT_HEADERS = {
  "x-robots-tag": "noindex, noai, noimageai",
  "tdm-reservation": "1",
  "cross-origin-resource-policy": "same-site",
  "x-content-type-options": "nosniff",
  "content-disposition": "inline",
};
// URL berubah tiap jam (lihat sign.ts), jadi aman di-cache browser selama umurnya.
const BROWSER_CACHE = "public, max-age=3600, immutable";
const EDGE_TTL_SEC = 86_400;

interface EdgeCache {
  match(req: Request): Promise<Response | undefined>;
  put(req: Request, res: Response): Promise<void>;
}
const edgeCache = (): EdgeCache | null => (globalThis as unknown as { caches?: { default?: EdgeCache } }).caches?.default ?? null;

export async function GET(req: Request, ctx: RouteContext<"/api/media/[...key]">) {
  const { key: parts } = await ctx.params;
  const key = parts.join("/");
  const url = new URL(req.url);
  if (!key.startsWith("pub/") || key.includes("..")) return new Response(null, { status: 404 });
  if (!(await verifyMedia(key, url.searchParams.get("e"), url.searchParams.get("s")))) return new Response("Tautan media sudah kedaluwarsa.", { status: 403 });
  if (req.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });

  if (key.endsWith(".m3u8")) return playlist(key);

  const range = parseRange(req.headers.get("range"));
  const cache = range ? null : edgeCache();
  const cacheKey = new Request(`https://media.cache/${key}`);
  const hit = await cache?.match(cacheKey).catch(() => undefined);
  if (hit) return new Response(hit.body, { headers: { ...Object.fromEntries(hit.headers), "cache-control": BROWSER_CACHE, "x-zavora-cache": "hit" } });

  const obj = await getObject(key, range ?? undefined);
  if (!obj) return new Response(null, { status: 404 });

  const headers: Record<string, string> = {
    ...PROTECT_HEADERS,
    "content-type": obj.contentType,
    "content-length": String(obj.size),
    "accept-ranges": "bytes",
    "cache-control": BROWSER_CACHE,
  };
  if (range) {
    headers["content-range"] = `bytes ${range.offset}-${range.offset + obj.size - 1}/${obj.total}`;
    return new Response(obj.body as BodyInit, { status: 206, headers });
  }
  if (!cache) return new Response(obj.body as BodyInit, { headers });

  // Satu bacaan R2 → dua aliran: ke browser dan ke cache PoP.
  const [toClient, toCache] = (obj.body instanceof Uint8Array ? new Response(obj.body as BodyInit).body! : obj.body).tee();
  after(() => cache.put(cacheKey, new Response(toCache, { headers: { ...headers, "cache-control": `public, s-maxage=${EDGE_TTL_SEC}` } })).catch(() => {}));
  return new Response(toClient, { headers });
}

/** Segmen relatif → URL /api/media bertanda tangan. Playlist kecil, jadi cukup dibaca utuh. */
async function playlist(key: string) {
  const text = await getText(key);
  if (text === null) return new Response(null, { status: 404 });
  const dir = key.slice(0, key.lastIndexOf("/") + 1);
  const lines = await Promise.all(
    text.split("\n").map((line) => {
      const l = line.trim();
      if (!l || l.startsWith("#")) return line;
      if (!/^[\w.-]+$/.test(l)) return "#"; // hanya nama segmen di folder yang sama
      return signMedia(dir + l);
    }),
  );
  return new Response(lines.join("\n"), {
    headers: { ...PROTECT_HEADERS, "content-type": "application/vnd.apple.mpegurl", "cache-control": "private, max-age=600" },
  });
}

/** "bytes=START-END" → offset/length. Hanya satu rentang (cukup untuk <audio>/<video>). */
function parseRange(h: string | null): { offset: number; length?: number } | null {
  const m = h?.match(/^bytes=(\d+)-(\d*)$/);
  if (!m) return null;
  const start = Number(m[1]);
  const end = m[2] ? Number(m[2]) : undefined;
  if (end !== undefined && end < start) return null;
  return { offset: start, length: end !== undefined ? end - start + 1 : undefined };
}
