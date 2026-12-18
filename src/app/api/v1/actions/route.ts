import { z } from "zod";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { invalidate, tag } from "@/lib/db/cache";
import { db } from "@/lib/db/client";
import { perMinute } from "@/lib/ratelimit";

/**
 * Satu pintu untuk aksi relasi ringan (toggle). Klien sudah memperbarui UI
 * secara optimistis; endpoint ini menjadikannya permanen. Idempoten: kirim
 * "on" dua kali tetap satu baris.
 */

const Body = z.object({
  type: z.enum(["apresiasi", "simpan-rak", "ikuti", "gabung-ruang", "ikut-jam", "aku-juga-mau"]),
  id: z.string().min(1).max(120),
  on: z.boolean(),
});

type Kind = z.infer<typeof Body>["type"];

const TABLE: Record<Kind, { table: string; col: string; lookup?: string }> = {
  apresiasi: { table: "appreciations", col: "karya_id" },
  "simpan-rak": { table: "saves", col: "karya_id" },
  ikuti: { table: "follows", col: "followee_id", lookup: "select id from users where handle = $1" },
  "gabung-ruang": { table: "ruang_members", col: "ruang_slug" },
  "ikut-jam": { table: "jam_participants", col: "jam_slug" },
  "aku-juga-mau": { table: "learn_me_too", col: "request_id" },
};

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  if (!(await perMinute("act", user.id))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const { type, id, on } = Body.parse(await req.json());
  const sql = db();
  const t = TABLE[type];
  const self = type === "ikuti" ? "follower_id" : "user_id";

  let target: string = id;
  if (t.lookup) {
    const rows = (await sql.query(t.lookup, [id])) as { id: string }[];
    if (!rows[0]) throw new HttpError(404, "Tidak ditemukan.");
    target = rows[0].id;
    if (target === user.id) throw new HttpError(400, "Tidak bisa mengikuti diri sendiri.");
  }

  if (on) {
    const inserted = (await sql.query(
      `insert into ${t.table} (${self}, ${t.col}) values ($1, $2) on conflict do nothing returning 1 as ok`,
      [user.id, target],
    )) as { ok: number }[];
    // Notifikasi hanya untuk aksi yang benar-benar baru.
    if (inserted.length && type === "apresiasi") {
      await sql.query(
        `insert into notifications (user_id, kind, actor_id, karya_id)
         select owner_id, 'apresiasi', $1, id from karya where id = $2 and owner_id <> $1`,
        [user.id, id],
      );
    }
    if (inserted.length && type === "ikuti") {
      await sql.query(`insert into notifications (user_id, kind, actor_id) values ($1, 'ikuti', $2)`, [target, user.id]);
    }
  } else {
    await sql.query(`delete from ${t.table} where ${self} = $1 and ${t.col} = $2`, [user.id, target]);
  }

  // Hitungan publik boleh basi sebentar (stale-while-revalidate).
  if (type === "apresiasi" || type === "simpan-rak") invalidate([tag.karya(id)]);
  if (type === "ikuti") invalidate([tag.user(id), tag.user(user.handle)]);
  if (type === "gabung-ruang") invalidate([tag.ruang(id)]);
  return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
});
