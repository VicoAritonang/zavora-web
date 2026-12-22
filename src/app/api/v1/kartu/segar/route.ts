import { z } from "zod";
import { authMode, handle, HttpError } from "@/lib/auth/session";
import { segarkanKartu } from "@/lib/db/kartu";
import { clientKey } from "@/lib/ai/guard";
import { perMinute } from "@/lib/ratelimit";

const Body = z.object({ handle: z.string().min(1).max(40).toLowerCase() });

/** Pengunjung profil memicu penyegaran satu kartu yang sudah tua. Tidak menerima URL dari klien. */
export const POST = handle(async (req: Request) => {
  if (authMode() !== "live") return Response.json({ sisa: 0 });
  if (!(await perMinute("act", `segar:${clientKey(req)}`))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  return Response.json(await segarkanKartu(Body.parse(await req.json()).handle), { headers: { "cache-control": "private, no-store" } });
});
