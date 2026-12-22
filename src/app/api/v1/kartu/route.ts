import { z } from "zod";
import { authMode, handle, HttpError, requireUser } from "@/lib/auth/session";
import { mintaKartu, urlKartu } from "@/lib/db/kartu";
import { clientKey, rateLimit } from "@/lib/ai/guard";
import { SOCIAL_ORDER } from "@/lib/core/social";
import type { SocialPlatform } from "@/lib/core/types";
import { perMinute } from "@/lib/ratelimit";

const Body = z.object({ platform: z.enum(SOCIAL_ORDER as [SocialPlatform, ...SocialPlatform[]]), url: z.string().max(400) });

/** Kartu untuk satu tautan yang ditempel kreator di editor. Harus masuk: server mengambil URL atas nama pengguna. */
export const POST = handle(async (req: Request) => {
  const live = authMode() === "live";
  const kunci = live ? (await requireUser()).id : clientKey(req);
  if (!rateLimit(`kartu:${kunci}`, 40, 60_000) || !(await perMinute("act", `kartu:${kunci}`))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const { platform, url: raw } = Body.parse(await req.json());
  const url = urlKartu(platform, raw);
  if (!url) throw new HttpError(400, "Tautan tidak valid.");
  return Response.json(await mintaKartu(platform, url, live), { headers: { "cache-control": "private, no-store" } });
});
