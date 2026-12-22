import { authMode, getSessionUser, handle } from "@/lib/auth/session";
import { akuDiLangit, karyaSaya } from "@/lib/langit/repo";

/** Keanggotaan dan bintang yang sudah disinari penonton ini. Pribadi, tidak dicache. */
export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/v1/langit/[slug]/aku">) => {
  const user = authMode() === "live" ? await getSessionUser() : null;
  if (!user) return Response.json({ anggota: false, host: false, sinari: [], karya: [] }, { headers: { "cache-control": "private, no-store" } });
  const [aku, karya] = await Promise.all([akuDiLangit(user.id, (await ctx.params).slug), karyaSaya(user.id)]);
  return Response.json({ ...aku, karya }, { headers: { "cache-control": "private, no-store" } });
});
