import { z } from "zod";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { KIND_RULES, newAssetId, normalizeMime, pipelineEnabled, presignUpload, type UploadKind } from "@/lib/media/pipeline";
import { perHour } from "@/lib/ratelimit";

/**
 * Izin unggah (kontrak §2): catat uploads(status='pending'), lalu beri
 * presigned POST ke S3. Isi berkas tidak pernah lewat Worker.
 */

const Body = z.object({
  kind: z.enum(["image", "audio", "video", "file"]),
  mime: z.string().max(100),
  bytes: z.number().int().positive(),
  filename: z.string().max(200).default(""),
  watermark: z.boolean().default(true),
});

export const POST = handle(async (req: Request) => {
  if (!pipelineEnabled()) throw new HttpError(404, "Unggah langsung belum aktif.");
  const user = await requireUser();
  const b = Body.parse(await req.json());
  const kind = b.kind as UploadKind;
  const mime = normalizeMime(b.mime);
  const rule = KIND_RULES[kind];
  if (!rule.mimes.includes(mime)) throw new HttpError(415, "Jenis berkas ini belum didukung.");
  if (b.bytes > rule.max) throw new HttpError(413, `Berkas terlalu besar (maks ${Math.round(rule.max / 1048576)} MB).`);
  if (!(await perHour("upload", user.id))) throw new HttpError(429, "Batas unggahan per jam tercapai. Coba lagi nanti.");

  const assetId = newAssetId();
  await db().query(`insert into uploads (id, user_id, kind, mime, bytes, filename, watermark) values ($1, $2, $3, $4, $5, $6, $7)`, [
    assetId,
    user.id,
    kind,
    mime,
    b.bytes,
    b.filename.replace(/[\u0000-\u001f]/g, "").slice(0, 200),
    b.watermark,
  ]);
  const upload = await presignUpload({ userId: user.id, assetId, handle: user.handle, kind, mime, watermark: b.watermark });
  return Response.json({ assetId, upload: { url: upload.url, fields: upload.fields }, expiresAt: upload.expiresAt }, { headers: { "cache-control": "private, no-store" } });
});
