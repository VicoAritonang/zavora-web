import { z } from "zod";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { cached, invalidate, tag } from "@/lib/db/cache";
import { db, withDb } from "@/lib/db/client";
import { perMinute } from "@/lib/ratelimit";

const listComments = cached(
  "comments",
  (karyaId: string) =>
    withDb(
      async (sql) =>
        (await sql.query(
          `select c.id, c.parent_id as "parentId", u.handle::text as author, c.body, c.at_ms as "atMs", c.created_at as "createdAt"
           from comments c join users u on u.id = c.author_id
           where c.karya_id = $1 and c.deleted_at is null
           order by c.created_at limit 200`,
          [karyaId],
        )) as { id: number; parentId: number | null; author: string; body: string; atMs: number | null; createdAt: string }[],
      [],
      { read: true },
    ),
  { revalidate: 120, tags: (karyaId) => [`${tag.karya(karyaId)}:comments`] },
);

export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/v1/karya/[id]/comments">) => {
  const { id } = await ctx.params;
  return Response.json({ comments: await listComments(id) }, { headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=300" } });
});

const Body = z.object({ body: z.string().trim().min(1).max(4000), parentId: z.number().int().positive().optional(), atMs: z.number().int().nonnegative().optional() });

export const POST = handle(async (req: Request, ctx: RouteContext<"/api/v1/karya/[id]/comments">) => {
  const user = await requireUser();
  if (!(await perMinute("comment", user.id))) throw new HttpError(429, "Tunggu sebentar sebelum berkomentar lagi.");
  const { id } = await ctx.params;
  const { body, parentId, atMs } = Body.parse(await req.json());
  const sql = db();
  const rows = (await sql.query(
    `with ins as (
       insert into comments (karya_id, author_id, parent_id, body, at_ms)
       select $1, $2, $3, $4, $5 where exists (select 1 from karya where id = $1 and status = 'published')
       returning id, karya_id
     ), notify as (
       insert into notifications (user_id, kind, actor_id, karya_id, payload)
       select k.owner_id, 'komentar', $2, k.id, jsonb_build_object('excerpt', left($4, 120))
       from ins join karya k on k.id = ins.karya_id where k.owner_id <> $2
     )
     select id from ins`,
    [id, user.id, parentId ?? null, body, atMs ?? null],
  )) as { id: number }[];
  if (!rows[0]) throw new HttpError(404, "Karya tidak ditemukan.");
  invalidate([`${tag.karya(id)}:comments`], true);
  invalidate([tag.karya(id)]);
  return Response.json({ id: rows[0].id }, { status: 201, headers: { "cache-control": "private, no-store" } });
});
