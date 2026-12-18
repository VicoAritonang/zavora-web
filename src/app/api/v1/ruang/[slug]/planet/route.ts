import { authMode, getSessionUser, handle, HttpError, requireUser } from "@/lib/auth/session";
import { deletePlanet, isRuangHost, membership, planetsOfRuang, savePlanet } from "@/lib/galaksi/repo";
import { PlanetInput } from "@/lib/galaksi/schema";
import { perMinute } from "@/lib/ratelimit";

/**
 * Planet Management sebuah Ruang. Membaca: siapa saja (planet live + draf
 * hanya untuk host). Menulis: host Ruang. Ruang tanpa planet tetap sah.
 */

const PRIVATE = { "cache-control": "private, no-store" };

export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/v1/ruang/[slug]/planet">) => {
  const { slug } = await ctx.params;
  const user = authMode() === "live" ? await getSessionUser() : null;
  const [planets, me] = await Promise.all([planetsOfRuang(slug), user ? membership(user.id, slug) : null]);
  const canManage = !!me?.host;
  return Response.json({ planets: canManage ? planets : planets.filter((p) => p.status === "live"), canManage, membership: me }, { headers: PRIVATE });
});

async function host(ctx: RouteContext<"/api/v1/ruang/[slug]/planet">) {
  if (authMode() !== "live") throw new HttpError(409, "Mode demo menyimpan planet di perangkat ini saja.");
  const user = await requireUser();
  if (!(await perMinute("act", user.id))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const { slug } = await ctx.params;
  if (!(await isRuangHost(user.id, slug))) throw new HttpError(403, "Hanya host Ruang yang bisa mengatur planetnya.");
  return { user, slug };
}

export const PUT = handle(async (req: Request, ctx: RouteContext<"/api/v1/ruang/[slug]/planet">) => {
  const { user, slug } = await host(ctx);
  const id = await savePlanet(user, slug, PlanetInput.parse(await req.json()));
  return Response.json({ ok: true, id }, { headers: PRIVATE });
});

export const DELETE = handle(async (req: Request, ctx: RouteContext<"/api/v1/ruang/[slug]/planet">) => {
  const { slug } = await host(ctx);
  const galaxy = new URL(req.url).searchParams.get("galaxy") ?? "";
  if (!(await deletePlanet(slug, galaxy))) throw new HttpError(404, "Planet tidak ditemukan.");
  return Response.json({ ok: true }, { headers: PRIVATE });
});
