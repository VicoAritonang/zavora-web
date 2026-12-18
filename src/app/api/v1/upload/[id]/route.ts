import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { isAssetId } from "@/lib/media/pipeline";

/** Status unggahan untuk komposer (polling ±2 dtk sampai ready/rejected/failed). Hanya pemilik. */
export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/v1/upload/[id]">) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  if (!isAssetId(id)) throw new HttpError(404, "Unggahan tidak ditemukan.");
  const rows = (await db().query(
    `select u.status, u.reason, u.karya_id as "karyaId",
            d.id as "dupId", d.title as "dupTitle", du.handle::text as "dupOwner"
     from uploads u
     left join karya d on d.id = u.dup_of
     left join users du on du.id = d.owner_id
     where u.id = $1 and u.user_id = $2`,
    [id, user.id],
  )) as { status: string; reason: string | null; karyaId: string | null; dupId: string | null; dupTitle: string | null; dupOwner: string | null }[];
  const r = rows[0];
  if (!r) throw new HttpError(404, "Unggahan tidak ditemukan.");
  return Response.json(
    {
      status: r.status,
      reason: r.reason,
      karyaId: r.karyaId,
      dup: r.dupId ? { id: r.dupId, title: r.dupTitle, owner: r.dupOwner } : null,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
});
