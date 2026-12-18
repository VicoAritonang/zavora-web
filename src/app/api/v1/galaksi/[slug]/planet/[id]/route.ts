import { handle, HttpError } from "@/lib/auth/session";
import { getAsteroids } from "@/lib/galaksi/repo";

/**
 * Asteroid (anggota yang memilih tampil + karyanya) satu planet. Dimuat
 * saat planet didekati, bukan bersama galaksinya, jadi membuka galaksi
 * tetap ringan berapa pun jumlah anggotanya. Publik dan bercache di CDN.
 */
export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/v1/galaksi/[slug]/planet/[id]">) => {
  const { id } = await ctx.params;
  if (!/^p_[a-z2-7]{12}$/.test(id)) throw new HttpError(400, "Planet tidak valid.");
  const data = await getAsteroids(id);
  if (!data) throw new HttpError(404, "Planet tidak ditemukan.");
  return Response.json(data, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } });
});
