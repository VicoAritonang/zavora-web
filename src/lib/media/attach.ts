import "server-only";
import { invalidate, tag } from "@/lib/db/cache";
import { db } from "@/lib/db/client";
import { enqueue, publishedJobs } from "@/lib/jobs";
import type { MediaKeys } from "./hydrate";

/**
 * Menyatukan hasil pemrosesan (webhook) dengan karya. Karya boleh ditayangkan
 * sebelum media siap (status 'processing'), jadi dua kejadian bisa datang
 * dalam urutan mana pun:
 *
 *   webhook ready → karya tayang      : webhook memanggil finishKarya()
 *   karya tayang  → webhook ready     : route karya memanggil finishKarya()
 *
 * Masing-masing membaca state lewat UPDATE … RETURNING pada baris uploads yang
 * sama, jadi tepat satu pihak melihat keduanya lengkap.
 */

export interface Variant {
  variant: string;
  key: string;
  mime: string;
  bytes?: number;
  width?: number;
  height?: number;
  durationMs?: number;
}

export interface MediaResult {
  v: 1;
  assetId: string;
  userId: string;
  status: "ready" | "rejected" | "failed";
  reason: string | null;
  original: { key: string; mime: string; bytes: number; sha256: string } | null;
  phash: string | null;
  variants: Variant[];
  hls: { key: string; segments: number } | null;
  durationMs: number | null;
}

/** Kunci yang disimpan di karya.media.keys dan ditandatangani saat dibaca (hydrate.ts). */
export function keysFrom(result: Pick<MediaResult, "variants" | "hls">): MediaKeys {
  const keys: MediaKeys = {};
  for (const v of result.variants) {
    if (v.variant === "display" || v.variant === "md" || v.variant === "thumb" || v.variant === "poster" || v.variant === "og" || v.variant === "audio" || v.variant === "video" || v.variant === "file") keys[v.variant] = v.key;
  }
  if (result.hls) keys.hls = result.hls.key;
  return keys;
}

/**
 * Pasang media ke karya dan tayangkan bila masih 'processing'. Idempoten:
 * dipanggil ulang (webhook berulang, proses ulang tanda air) hanya memperbarui kunci.
 */
export async function finishKarya(karyaId: string, result: MediaResult) {
  const sql = db();
  const keys = keysFrom(result);
  const display = result.variants.find((v) => v.variant === "display");
  const rows = (await sql.query(
    `with prev as (select status from karya where id = $1)
     update karya k set
       media = jsonb_build_object('img', $2::boolean, 'alt', k.media->'alt', 'keys', $3::jsonb),
       art = case when $4::real is not null then jsonb_set(k.art, '{ratio}', to_jsonb($4::real)) else k.art end,
       status = case when k.status = 'processing' then 'published'::karya_status else k.status end,
       published_at = case when k.status = 'processing' then now() else k.published_at end
     from prev, users u
     where k.id = $1 and u.id = k.owner_id
     returning prev.status::text as was, u.handle::text as handle, k.ruang_slug`,
    [karyaId, !!display, JSON.stringify(keys), display?.width && display.height ? display.width / display.height : null],
  )) as { was: string; handle: string; ruang_slug: string | null }[];
  const r = rows[0];
  if (!r) return;
  await sql.query(`update media_assets set karya_id = $1 where upload_id = $2 and karya_id is null`, [karyaId, result.assetId]);
  const tags = [tag.karya(karyaId), tag.user(r.handle)];
  if (r.was === "processing") {
    tags.push(tag.feed);
    if (r.ruang_slug) tags.push(tag.ruang(r.ruang_slug));
    await enqueue(publishedJobs(karyaId));
  }
  invalidate(tags, true);
}

/** Media ditolak/gagal setelah karya ditayangkan: kembalikan ke draf dan beri tahu pemilik. */
export async function failKarya(karyaId: string, reason: string) {
  const sql = db();
  const rows = (await sql.query(
    `update karya set status = 'draft' where id = $1 and status = 'processing' returning owner_id`,
    [karyaId],
  )) as { owner_id: string }[];
  if (!rows[0]) return;
  await sql.query(`insert into notifications (user_id, kind, karya_id, payload) values ($1, 'unggah-gagal', $2, jsonb_build_object('reason', $3::text))`, [rows[0].owner_id, karyaId, reason]);
}
