import { z } from "zod";
import { randomToken } from "@/lib/auth/crypto";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { RASA_DIMS } from "@/lib/core/types";
import { invalidate, tag } from "@/lib/db/cache";
import { db } from "@/lib/db/client";
import { KARYA_COLS, karyaFromRow, type KaryaRow } from "@/lib/db/repo";
import { enqueue, publishedJobs } from "@/lib/jobs";
import { finishKarya, keysFrom, type MediaResult } from "@/lib/media/attach";
import { isAssetId } from "@/lib/media/pipeline";
import { perHour } from "@/lib/ratelimit";

/**
 * Tayangkan karya. Dua jalur berkas:
 *  - `assetId` (pipeline S3 → Lambda): boleh tayang sebelum media siap. Karya
 *    disimpan 'processing' dan otomatis 'published' saat webhook ready tiba.
 *  - `media` (mode lokal tanpa AWS): kunci turunan dari /api/v1/upload.
 * Keaslian diperiksa, lalu cache feed & profil ditandai basi.
 */

const Key = z.string().max(200).regex(/^pub\/[0-9a-f-]{36}\/[A-Za-z0-9_-]{6,24}\/[a-z]+\.[a-z0-9]{1,5}$/);

const Body = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(4000).default(""),
  format: z.enum(["kanvas", "panel", "cetak", "gelombang", "layar", "halaman", "repo", "cartridge", "alas", "studi-kasus", "lookbook", "panggung", "buku", "dunia", "situs"]),
  craft: z.enum(["ilustrasi", "komik", "musik", "tulisan", "foto", "film", "tech", "game", "3d", "desain", "kriya", "performa", "arsitektur"]),
  tags: z.array(z.string().trim().toLowerCase().max(30)).max(12).default([]),
  ruang: z.string().max(60).nullable().default(null),
  jam: z.string().max(60).nullable().default(null),
  wantsCritique: z.boolean().default(false),
  critiqueFocus: z.array(z.string().max(30)).max(6).default([]),
  aiLabel: z.enum(["none", "assisted"]),
  rasa: z.array(z.number().min(0).max(1)).length(RASA_DIMS.length),
  palette: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(8).default([]),
  ratio: z.number().min(0.2).max(5).default(1),
  alt: z.string().trim().max(400).default(""),
  durationSec: z.number().min(0).max(36_000).optional(),
  media: z.object({ display: Key.optional(), thumb: Key.optional(), audio: Key.optional(), video: Key.optional(), file: Key.optional() }).default({}),
  assetId: z.string().refine(isAssetId).optional(),
  /** sha256 & dHash dari berkas ASLI, dihitung di browser */
  sha256: z.string().regex(/^[A-Za-z0-9_-]{43}$/).optional(),
  phash: z.string().regex(/^[0-9a-f]{16}$/).optional(),
  width: z.number().int().positive().max(20000).optional(),
  height: z.number().int().positive().max(20000).optional(),
  protection: z.object({ watermark: z.boolean(), allowDownload: z.boolean(), aiTraining: z.boolean() }),
  /** lanjutkan walau mirip karya lain (setelah pengguna menyatakan ini karyanya sendiri) */
  confirmOriginal: z.boolean().default(false),
});

const slugify = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "karya";

interface UploadRow {
  status: string;
  reason: string | null;
  kind: string;
  result: MediaResult | null;
  dup_of: string | null;
}

/** Kode penolakan Lambda (kontrak §3) → pesan untuk kreator. */
const REJECT_COPY: Record<string, string> = {
  "mime-mismatch": "Isi berkas tidak sesuai jenisnya. Coba ekspor ulang berkasnya.",
  "too-long": "Durasinya terlalu panjang (video maks 10 menit).",
  corrupt: "Berkasnya rusak atau tidak bisa dibaca.",
};

const hexToBits = (hex: string) => [...hex].map((c) => parseInt(c, 16).toString(2).padStart(4, "0")).join("");

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  if (!(await perHour("karya", user.id))) throw new HttpError(429, "Kamu sudah menayangkan banyak karya dalam sejam. Istirahat sebentar ya.");
  const b = Body.parse(await req.json());
  for (const key of Object.values(b.media)) if (key && !key.startsWith(`pub/${user.id}/`)) throw new HttpError(403, "Berkas ini bukan milikmu.");
  if (b.format !== "halaman" && !b.assetId && !b.media.display && !b.media.audio && !b.media.video && !b.media.file) throw new HttpError(400, "Unggah berkas karyanya dulu.");

  const sql = db();

  // Pipeline: unggahan harus milik pengguna ini, belum dipakai, dan tidak ditolak.
  let upload: UploadRow | null = null;
  if (b.assetId) {
    const rows = (await sql.query(
      `select status, reason, kind, result, dup_of, karya_id from uploads where id = $1 and user_id = $2`,
      [b.assetId, user.id],
    )) as (UploadRow & { karya_id: string | null })[];
    if (!rows[0]) throw new HttpError(404, "Unggahan tidak ditemukan. Pilih berkasnya lagi.");
    if (rows[0].karya_id) throw new HttpError(409, "Berkas ini sudah dipakai karya lain.");
    if (rows[0].status === "rejected") throw new HttpError(422, REJECT_COPY[rows[0].reason ?? ""] ?? "Berkas ini tidak bisa diproses. Coba berkas lain.");
    if (rows[0].status === "failed") throw new HttpError(422, "Pemrosesan berkas gagal. Coba unggah lagi.");
    upload = rows[0];
  }

  // Keaslian: berkas identik atau sangat mirip milik orang lain. Hash server (Lambda) lebih dipercaya.
  if (upload?.dup_of && !b.confirmOriginal) {
    const m = (await sql.query(`select k.id, k.title, u.handle::text as owner from karya k join users u on u.id = k.owner_id where k.id = $1`, [upload.dup_of])) as { id: string; title: string; owner: string }[];
    if (m[0]) return Response.json({ error: "mirip", match: m[0], message: "Karya ini sangat mirip dengan karya yang sudah tayang." }, { status: 409 });
  }
  if ((b.sha256 || b.phash) && !b.confirmOriginal) {
    const match = (await sql.query(
      `select k.id, k.title, u.handle::text as owner,
              (m.sha256 = $2) as exact
       from media_assets m join karya k on k.id = m.karya_id join users u on u.id = k.owner_id
       where m.owner_id <> $1 and k.status = 'published'
         and (m.sha256 = $2 or ($3::bit(64) is not null and m.phash is not null and bit_count(m.phash # $3::bit(64)) <= 6))
       order by exact desc limit 1`,
      [user.id, b.sha256 ?? null, b.phash ? hexToBits(b.phash) : null],
    )) as { id: string; title: string; owner: string; exact: boolean }[];
    if (match[0]) {
      return Response.json(
        { error: "mirip", match: match[0], message: match[0].exact ? "Berkas ini identik dengan karya yang sudah tayang." : "Karya ini sangat mirip dengan karya yang sudah tayang." },
        { status: 409 },
      );
    }
  }

  const id = `u-${randomToken(8).toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
  const meta: Record<string, unknown> = {};
  if (b.format === "gelombang") meta.audio = { bpm: 0, key: "", durationSec: Math.round(b.durationSec ?? 0), progression: 0, timbre: "ambient" };
  if (b.format === "layar") {
    const d = Math.round(b.durationSec ?? 0);
    meta.video = { duration: `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`, aspect: b.ratio < 1 ? "9:16" : "16:9", chapters: [] };
  }
  const ready = upload?.status === "ready" && upload.result;
  const keys = upload ? (ready ? keysFrom(upload.result!) : {}) : b.media;
  const img = upload ? upload.kind === "image" || upload.kind === "video" : !!b.media.display;
  const media = { img, alt: b.alt || undefined, keys };
  // Menunggu media dari Lambda: belum terlihat publik sampai webhook ready.
  const waiting = !!upload && !ready;
  let status: "processing" | "published" = waiting ? "processing" : "published";
  const art = { scene: b.format === "gelombang" ? "dusk-field" : "blobs", seed: Math.floor(Math.random() * 1000), ratio: b.ratio };
  const rasa = `[${b.rasa.map((x) => x.toFixed(4)).join(",")}]`;

  let rows = (await sql.query(
    `with ins as (
       insert into karya (id, slug, owner_id, title, format, craft, description, tags, rasa, palette, art, meta, media,
                          ruang_slug, jam_slug, wants_critique, critique_focus, ai_label, protection, is_first, status)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::vector, $10, $11, $12, $13,
               (select slug from ruang where slug = $14), (select slug from jams where slug = $15),
               $16, $17, $18, $19, not exists (select 1 from karya where owner_id = $3), $20::karya_status)
       returning *
     )
     select ${KARYA_COLS} from ins k join users u on u.id = k.owner_id`,
    [id, slugify(b.title), user.id, b.title, b.format, b.craft, b.description, b.tags, rasa, b.palette, JSON.stringify(art), JSON.stringify(meta), JSON.stringify(media), b.ruang, b.jam, b.wantsCritique, b.critiqueFocus, b.aiLabel, JSON.stringify(b.protection), status],
  )) as KaryaRow[];

  if (upload && b.assetId) {
    // Tautkan unggahan. RETURNING memberi status TERKINI: bila webhook ready tiba
    // di antara SELECT di atas dan baris ini, karya diselesaikan di sini.
    const linked = (await sql.query(
      `update uploads set karya_id = $2, confirmed_original = $3 where id = $1 and karya_id is null returning status, result`,
      [b.assetId, id, b.confirmOriginal],
    )) as { status: string; result: MediaResult | null }[];
    await sql.query(`update media_assets set karya_id = $1 where upload_id = $2 and karya_id is null`, [id, b.assetId]);
    if (waiting && linked[0]?.status === "ready" && linked[0].result) {
      await finishKarya(id, linked[0].result);
      status = "published";
      rows = (await sql.query(`select ${KARYA_COLS} from karya k join users u on u.id = k.owner_id where k.id = $1`, [id])) as KaryaRow[];
    }
  }

  const assets = upload ? [] : (Object.entries(b.media).filter(([, key]) => key) as [string, string][]);
  if (assets.length) {
    await sql.query(
      `insert into media_assets (id, owner_id, karya_id, variant, storage_key, mime, bytes, width, height, duration_ms, sha256, phash)
       select $1 || '-' || v, $2, $1, v, key,
              case v when 'display' then 'image/webp' when 'thumb' then 'image/webp' when 'audio' then 'audio/*' when 'video' then 'video/*' else 'application/octet-stream' end,
              0, $3, $4, $5,
              case when v in ('display', 'audio', 'video', 'file') then $6 end,
              case when v = 'display' and $7::text is not null then $7::bit(64) end
       from unnest($8::text[], $9::text[]) as t(v, key)`,
      [id, user.id, b.width ?? null, b.height ?? null, b.durationSec ? Math.round(b.durationSec * 1000) : null, b.sha256 ?? null, b.phash ? hexToBits(b.phash) : null, assets.map(([v]) => v), assets.map(([, k]) => k)],
    );
  }
  if (b.jam) await sql.query(`insert into jam_participants (jam_slug, user_id) select slug, $2 from jams where slug = $1 on conflict do nothing`, [b.jam, user.id]);

  // Yang menunggu media diselesaikan finishKarya() (cache + job) saat webhook tiba.
  if (!waiting) {
    invalidate([tag.feed, tag.user(user.handle)], true);
    if (b.ruang) invalidate([tag.ruang(b.ruang), tag.langit(b.ruang), tag.semuaLangit]);
    await enqueue(publishedJobs(id));
  }
  return Response.json({ karya: await karyaFromRow(rows[0]), status }, { status: 201, headers: { "cache-control": "private, no-store" } });
});
