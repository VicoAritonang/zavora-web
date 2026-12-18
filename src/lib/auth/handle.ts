import "server-only";
import { cached, invalidate, tag } from "@/lib/db/cache";
import { db, withDb } from "@/lib/db/client";
import { HANDLE_CHANGES_PER_WINDOW, HANDLE_HOLD_DAYS, handleProblem, normalizeHandle, suggestHandles, type HandleProblem } from "@/lib/core/handle";
import { enqueue } from "@/lib/jobs";

/**
 * Sisi server @handle (aturan bentuknya di lib/core/handle.ts).
 * Penggantian berjalan di satu fungsi SQL (`change_handle`, migrasi 002)
 * supaya cek ketersediaan, masa tahan, batas ganti, dan update terjadi
 * dalam satu transaksi.
 */

export type HandleUnavailable = HandleProblem | "taken" | "held" | "limit" | "same";

export interface HandleCheck {
  handle: string;
  ok: boolean;
  reason?: HandleUnavailable;
  suggestions?: string[];
  /** handle ini milik penanya sendiri yang sedang ditahan: bisa diambil kembali */
  reclaim?: boolean;
}

async function takenSet(candidates: string[], userId: string | null) {
  const rows = (await db().query(
    `select c as handle from unnest($1::citext[]) c
     where exists (select 1 from users where handle = c and ($2::uuid is null or id <> $2::uuid))
        or exists (select 1 from handle_history where handle = c and hold_until > now() and ($2::uuid is null or user_id <> $2::uuid))
        or exists (select 1 from reserved_handles where handle = c)`,
    [candidates, userId],
  )) as { handle: string }[];
  return new Set(rows.map((r) => r.handle.toLowerCase()));
}

/** Apakah `raw` bisa dipakai oleh `userId` (null = tamu / pendaftaran baru). */
export async function checkHandle(raw: string, userId: string | null): Promise<HandleCheck> {
  const handle = normalizeHandle(raw);
  const problem = handleProblem(handle);
  if (problem) return { handle, ok: false, reason: problem };
  const rows = (await db().query(
    `select
       (select id from users where handle = $1) as owner,
       (select user_id from handle_history where handle = $1 and hold_until > now()) as holder,
       exists (select 1 from reserved_handles where handle = $1) as reserved`,
    [handle],
  )) as { owner: string | null; holder: string | null; reserved: boolean }[];
  const { owner, holder, reserved } = rows[0];
  if (reserved) return { handle, ok: false, reason: "reserved" };
  if (owner && owner === userId) return { handle, ok: false, reason: "same" };
  const reason: HandleUnavailable | null = owner ? "taken" : holder && holder !== userId ? "held" : null;
  if (!reason) return { handle, ok: true, reclaim: !!holder && holder === userId };
  const pool = suggestHandles(handle, () => false, 8);
  const busy = await takenSet(pool, userId);
  return { handle, ok: false, reason, suggestions: pool.filter((h) => !busy.has(h)).slice(0, 3) };
}

export interface HandleQuota {
  used: number;
  limit: number;
  /** kapan jatah ganti berikutnya terbuka (ISO), bila sedang habis */
  nextAt: string | null;
}

export async function handleQuota(userId: string): Promise<HandleQuota> {
  const rows = (await db().query(
    `select created_at from handle_changes where user_id = $1 and created_at > now() - make_interval(days => $2) order by created_at`,
    [userId, HANDLE_HOLD_DAYS],
  )) as { created_at: string }[];
  const used = rows.length;
  const nextAt = used >= HANDLE_CHANGES_PER_WINDOW ? new Date(new Date(rows[0].created_at).getTime() + HANDLE_HOLD_DAYS * 86_400_000).toISOString() : null;
  return { used, limit: HANDLE_CHANGES_PER_WINDOW, nextAt };
}

export class HandleError extends Error {
  constructor(public reason: HandleUnavailable) {
    super(reason);
  }
}

/** Ganti handle. Mengembalikan handle lama. Melempar HandleError. */
export async function changeHandle(userId: string, raw: string) {
  const next = normalizeHandle(raw);
  const problem = handleProblem(next);
  if (problem) throw new HandleError(problem);
  let old: string;
  try {
    const rows = (await db().query(`select change_handle($1, $2, $3, $4)::text as old`, [userId, next, HANDLE_HOLD_DAYS, HANDLE_CHANGES_PER_WINDOW])) as { old: string }[];
    old = rows[0].old;
  } catch (e) {
    const msg = (e as { message?: string }).message ?? "";
    const known = (["taken", "held", "reserved", "invalid", "limit", "same"] as const).find((k) => msg.includes(k));
    // 23505: dua orang mengambil handle yang sama di detik yang sama
    if ((e as { code?: string }).code === "23505") throw new HandleError("taken");
    if (known) throw new HandleError(known === "invalid" ? "chars" : known);
    throw e;
  }
  await afterRename(userId, old, next);
  return old;
}

/**
 * Data publik yang membawa handle (profil, karya, asteroid) dicache per
 * handle. Setelah ganti, semua tag yang menyebut handle lama ditandai basi.
 */
async function afterRename(userId: string, old: string, next: string) {
  const sql = db();
  const [karya, planets] = (await Promise.all([
    sql.query(`select id from karya where owner_id = $1`, [userId]),
    sql.query(`select p.id from planets p join ruang_members m on m.ruang_slug = p.ruang_slug where m.user_id = $1`, [userId]),
  ])) as [{ id: string }[], { id: string }[]];
  invalidate([tag.user(old), tag.user(next), tag.feed, ...karya.map((k) => tag.karya(k.id)), ...planets.map((p) => tag.planet(p.id))], true);
  await enqueue([{ type: "search.index", payload: { entity: "creator", id: next }, dedupeKey: `search.index:creator:${next}` }]);
}

/**
 * Handle lama yang masih dalam masa tahan → handle pemiliknya sekarang.
 * Dipakai halaman profil untuk mengalihkan tautan lama (307, bukan 308:
 * setelah dilepas, handle itu bisa menjadi milik orang lain).
 */
export const movedHandle = cached(
  "handle-moved",
  (old: string) =>
    withDb(async (sql) => {
      const rows = (await sql.query(
        `select u.handle::text as handle from handle_history h join users u on u.id = h.user_id
         where h.handle = $1 and h.hold_until > now()`,
        [old],
      )) as { handle: string }[];
      return rows[0]?.handle ?? null;
    }, null, { read: true }),
  { revalidate: 300, tags: (old) => [tag.user(old)] },
);
