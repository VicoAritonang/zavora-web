import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { isPageSlug } from "@/lib/core/links";
import { LinkPageInput } from "@/lib/core/links-schema";
import { deleteLinkPage, saveLinkPage } from "@/lib/db/links";
import { perMinute } from "@/lib/ratelimit";

const PRIVATE = { "cache-control": "private, no-store" };

/** Buat atau perbarui satu halaman tautan. `[slug]` = alamat saat ini (sebelum diganti). */
export const PUT = handle(async (req: Request, ctx: RouteContext<"/api/v1/links/[slug]">) => {
  const user = await requireUser();
  if (!(await perMinute("act", user.id))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const { slug } = await ctx.params;
  if (!isPageSlug(slug)) throw new HttpError(400, "Alamat halaman tidak valid.");
  const page = LinkPageInput.parse(await req.json());
  await saveLinkPage(user, page, slug !== page.slug ? slug : undefined);
  return Response.json({ ok: true }, { headers: PRIVATE });
});

export const DELETE = handle(async (_req: Request, ctx: RouteContext<"/api/v1/links/[slug]">) => {
  const user = await requireUser();
  const { slug } = await ctx.params;
  if (!isPageSlug(slug)) throw new HttpError(400, "Alamat halaman tidak valid.");
  await deleteLinkPage(user, slug);
  return Response.json({ ok: true }, { headers: PRIVATE });
});
