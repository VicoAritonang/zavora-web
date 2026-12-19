import { z } from "zod";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { tiruProfil } from "@/lib/db/profil";
import { perMinute } from "@/lib/ratelimit";

/** Tiru tata letak profil lain ke profil sendiri (gaya + susunan, tanpa isi). */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  if (!(await perMinute("act", user.id))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const { dari } = z.object({ dari: z.string().regex(/^[a-z0-9._]{2,30}$/) }).parse(await req.json());
  await tiruProfil(user, dari);
  return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
});
