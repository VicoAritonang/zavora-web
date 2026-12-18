import { z } from "zod";
import { handle } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { failKarya, finishKarya, type MediaResult } from "@/lib/media/attach";
import { hexToB64url, isAssetId, verifySignature } from "@/lib/media/pipeline";

/**
 * Webhook dari Lambda zavora-media-processor (kontrak §3).
 *
 *  - Tanda tangan x-zavora-signature wajib (MEDIA_WEBHOOK_SECRET atau _NEXT), umur ≤ 300 dtk.
 *  - Idempoten per assetId: webhook yang datang lagi setelah `ready` tidak mengubah apa pun.
 *  - Bukan 2xx → Lambda mencoba ulang. Karena itu galat sementara (DB) dibiarkan 500,
 *    sedangkan data yang memang tidak bisa diproses dijawab 200 + ignored.
 */

const Variant = z.object({
  variant: z.string().max(20),
  key: z.string().max(300).regex(/^pub\//),
  mime: z.string().max(100),
  bytes: z.number().int().nonnegative().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  durationMs: z.number().int().nonnegative().optional(),
});

const Body = z.object({
  v: z.literal(1),
  assetId: z.string(),
  userId: z.string().uuid(),
  status: z.enum(["ready", "rejected", "failed"]),
  reason: z.string().max(60).nullable().default(null),
  original: z.object({ key: z.string().regex(/^orig\//), mime: z.string(), bytes: z.number().int().nonnegative(), sha256: z.string().regex(/^[0-9a-f]{64}$/) }).nullable().default(null),
  phash: z.string().regex(/^[01]{64}$/).nullable().default(null),
  variants: z.array(Variant).max(20).default([]),
  hls: z.object({ key: z.string().regex(/^pub\/.+\.m3u8$/), segments: z.number().int().nonnegative() }).nullable().default(null),
  durationMs: z.number().int().nonnegative().nullable().default(null),
});

const OK = (extra: Record<string, unknown> = {}) => Response.json({ ok: true, ...extra });

export const POST = handle(async (req: Request) => {
  const raw = await req.text();
  if (!(await verifySignature(req.headers.get("x-zavora-signature"), raw, [process.env.MEDIA_WEBHOOK_SECRET, process.env.MEDIA_WEBHOOK_SECRET_NEXT]))) {
    return Response.json({ error: "signature" }, { status: 401 });
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "json" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return Response.json({ error: "body", issues: parsed.error.issues.slice(0, 3) }, { status: 400 });
  const b = parsed.data as MediaResult;
  if (!isAssetId(b.assetId)) return OK({ ignored: "bad-asset" });
  // Setiap kunci harus berada di folder aset ini: Lambda tidak boleh menunjuk berkas orang lain.
  const prefix = `pub/${b.userId}/${b.assetId}/`;
  if (b.variants.some((v) => !v.key.startsWith(prefix)) || (b.hls && !b.hls.key.startsWith(prefix))) return Response.json({ error: "key" }, { status: 400 });

  const sql = db();
  const sha = b.original ? hexToB64url(b.original.sha256) : null;
  const ready = b.status === "ready";

  // Urutan penting: semua hasil (berkas, duplikat) ditulis SEBELUM status menjadi
  // ready, karena komposer membaca status dan dup_of sekaligus.
  let dupOf: string | null = null;
  if (ready) {
    // Catat semua berkas (asli + turunan + playlist). Segmen HLS cukup dihitung di playlist.
    const all = [
      ...(b.original ? [{ variant: "original", key: b.original.key, mime: b.original.mime, bytes: b.original.bytes }] : []),
      ...b.variants,
      ...(b.hls ? [{ variant: "hls", key: b.hls.key, mime: "application/vnd.apple.mpegurl", bytes: 0 }] : []),
    ];
    // storage_key unik: satu baris per berkas walau dua varian menunjuk berkas yang sama.
    const rows = all.filter((r, i) => all.findIndex((x) => x.key === r.key) === i);
    await sql.query(
      `insert into media_assets (id, owner_id, karya_id, upload_id, variant, storage_key, mime, bytes, width, height, duration_ms, sha256, phash)
       select $1 || '-' || x.variant, $2, u.karya_id, $1, x.variant, x.key, x.mime, coalesce(x.bytes, 0), x.width, x.height, x.duration_ms,
              case when x.variant in ('original', 'display', 'audio', 'video', 'file') then $3 end,
              case when x.variant in ('original', 'display') then $4::bit(64) end
       from jsonb_to_recordset($5::jsonb) as x(variant text, key text, mime text, bytes bigint, width int, height int, duration_ms int)
       join uploads u on u.id = $1 and u.user_id = $2
       on conflict (id) do update set storage_key = excluded.storage_key, bytes = excluded.bytes, width = excluded.width, height = excluded.height`,
      [b.assetId, b.userId, sha, b.phash, JSON.stringify(rows.map((r) => ({ ...r, duration_ms: "durationMs" in r ? r.durationMs : null })))],
    );
    // Keaslian dari hash server: identik (sha256) atau sangat mirip (dHash ≤ 6 bit) milik orang lain.
    const dup = (await sql.query(
      `select k.id from media_assets m join karya k on k.id = m.karya_id
       where m.owner_id <> $1 and k.status = 'published'
         and (m.sha256 = $2 or ($3::bit(64) is not null and m.phash is not null and bit_count(m.phash # $3::bit(64)) <= 6))
       order by (m.sha256 = $2) desc limit 1`,
      [b.userId, sha, b.phash],
    )) as { id: string }[];
    dupOf = dup[0]?.id ?? null;
  }

  const updated = (await sql.query(
    `update uploads set status = $3, reason = $4, result = $5::jsonb, sha256 = $6, phash = $7::bit(64), dup_of = $8
     where id = $1 and user_id = $2 and status <> 'ready'
     returning karya_id, confirmed_original`,
    [b.assetId, b.userId, b.status, b.reason, JSON.stringify(b), sha, b.phash, dupOf],
  )) as { karya_id: string | null; confirmed_original: boolean }[];
  if (!updated[0]) {
    const exists = (await sql.query(`select status from uploads where id = $1`, [b.assetId])) as { status: string }[];
    return OK({ ignored: exists[0] ? "already-ready" : "unknown-asset" });
  }
  const { karya_id: karyaId, confirmed_original: confirmed } = updated[0];

  if (!ready) {
    if (karyaId) await failKarya(karyaId, b.reason ?? b.status);
    return OK();
  }
  // Sudah tayang tanpa pernyataan "ini karyaku": masuk antrean moderasi, tidak diblokir otomatis.
  if (dupOf && karyaId && !confirmed) {
    await sql.query(`insert into reports (karya_id, reason, details) values ($1, 'repost', $2)`, [karyaId, `Otomatis: berkas identik/sangat mirip dengan karya ${dupOf}.`]);
  }

  if (karyaId) await finishKarya(karyaId, b);
  return OK();
});
