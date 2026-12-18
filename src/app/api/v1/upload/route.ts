import { rateLimit } from "@/lib/ai/guard";
import { randomToken } from "@/lib/auth/crypto";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { putObject } from "@/lib/media/storage";

/**
 * Unggah satu berkas turunan. Gambar sudah diolah di browser (EXIF hilang,
 * diperkecil, opsional bertanda air), jadi server hanya memeriksa jenis &
 * ukuran lalu menyimpannya. Audio/video disimpan apa adanya.
 *
 * Form: file, variant (display | thumb | audio | video | file), batch (opsional:
 * id unggahan dari permintaan pertama, supaya semua turunan satu folder).
 */

const LIMITS: Record<string, { mime: RegExp; max: number }> = {
  display: { mime: /^image\/(webp|jpeg|png)$/, max: 8 << 20 },
  thumb: { mime: /^image\/(webp|jpeg|png)$/, max: 2 << 20 },
  audio: { mime: /^audio\/(mpeg|mp3|wav|x-wav|wave|ogg|flac|x-flac|mp4|aac|x-m4a|webm)$/, max: 50 << 20 },
  video: { mime: /^video\/(mp4|webm|quicktime)$/, max: 95 << 20 },
  file: { mime: /^(application\/pdf|model\/gltf-binary|model\/gltf\+json|text\/plain|text\/markdown|application\/octet-stream)$/, max: 50 << 20 },
};

const EXT: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "application/pdf": "pdf", "model/gltf-binary": "glb" };

/** Cek tanda tangan biner gambar: Content-Type dari klien tidak bisa dipercaya. */
function looksLikeImage(b: Uint8Array) {
  const jpeg = b[0] === 0xff && b[1] === 0xd8;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const webp = b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45;
  return jpeg || png || webp;
}

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  if (!rateLimit(`upload:${user.id}`, 40, 3_600_000)) throw new HttpError(429, "Batas unggahan per jam tercapai. Coba lagi nanti.");

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const variant = String(form?.get("variant") ?? "");
  const batch = String(form?.get("batch") ?? "") || randomToken(9);
  if (!(file instanceof File) || !LIMITS[variant]) throw new HttpError(400, "Berkas tidak dikenali.");
  if (!/^[A-Za-z0-9_-]{6,24}$/.test(batch)) throw new HttpError(400, "Batch tidak valid.");

  const rule = LIMITS[variant];
  const mime = file.type || "application/octet-stream";
  if (!rule.mime.test(mime)) throw new HttpError(415, "Jenis berkas ini belum didukung.");
  if (file.size > rule.max) throw new HttpError(413, `Berkas terlalu besar (maks ${Math.round(rule.max / 1048576)} MB).`);

  const data = await file.arrayBuffer();
  if ((variant === "display" || variant === "thumb") && !looksLikeImage(new Uint8Array(data, 0, Math.min(12, data.byteLength)))) {
    throw new HttpError(415, "Isi berkas bukan gambar.");
  }

  const ext = EXT[mime] ?? (file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin");
  const key = `pub/${user.id}/${batch}/${variant}.${ext}`;
  await putObject(key, data, mime);
  return Response.json({ key, batch, bytes: data.byteLength, mime }, { status: 201, headers: { "cache-control": "private, no-store" } });
});
