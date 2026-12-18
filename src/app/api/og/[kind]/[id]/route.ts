import { ogKey } from "@/lib/db/repo";
import { getObject } from "@/lib/media/storage";

/**
 * Kartu pratinjau tautan (WhatsApp, X, Telegram): og.jpg 1200×630 yang sudah
 * bertanda air, dibuat Lambda. Sengaja tanpa tanda tangan dan tanpa
 * Cross-Origin-Resource-Policy supaya crawler pratinjau bisa mengambilnya;
 * resolusinya tidak melebihi sampul, jadi tidak berguna sebagai salinan karya.
 * Crawler AI tetap ditolak AI Crawl Control dan robots.txt.
 *
 *   /api/og/k/{karyaId}   /api/og/u/{handle}
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/og/[kind]/[id]">) {
  const { kind, id } = await ctx.params;
  if ((kind !== "k" && kind !== "u") || id.length > 80) return new Response(null, { status: 404 });
  const key = await ogKey(kind, kind === "u" ? decodeURIComponent(id).toLowerCase() : id);
  if (!key?.startsWith("pub/")) return new Response(null, { status: 404 });
  const obj = await getObject(key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body as BodyInit, {
    headers: {
      "content-type": obj.contentType,
      "content-length": String(obj.size),
      "cache-control": "public, max-age=86400, s-maxage=604800",
      "x-robots-tag": "noindex, noai, noimageai",
      "tdm-reservation": "1",
      "x-content-type-options": "nosniff",
    },
  });
}
