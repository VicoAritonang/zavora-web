import { z } from "zod";
import { handle } from "@/lib/auth/session";
import { hasDb } from "@/lib/db/client";
import { countLinkHit } from "@/lib/db/links";
import { perMinute } from "@/lib/ratelimit";

/**
 * Kunjungan halaman tautan dan klik tombolnya, dikirim lewat sendBeacon.
 * Tautan tetap langsung ke tujuannya (bukan lewat pengalih), jadi halaman
 * tetap jalan tanpa JavaScript dan tidak bisa dipakai sebagai open redirect.
 */
const Body = z.object({ handle: z.string().min(1).max(40), page: z.string().min(1).max(40), item: z.string().max(20).optional() });

export const POST = handle(async (req: Request) => {
  if (!hasDb()) return new Response(null, { status: 204 });
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  if (!(await perMinute("act", `hit:${ip}`))) return new Response(null, { status: 204 });
  const b = Body.parse(JSON.parse((await req.text()) || "{}"));
  await countLinkHit(b.handle.toLowerCase(), b.page, b.item ?? null);
  return new Response(null, { status: 204 });
});
