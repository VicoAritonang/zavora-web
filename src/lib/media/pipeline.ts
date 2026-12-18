import "server-only";
import { presignPost } from "@/lib/aws/sigv4";
import { safeEqual } from "@/lib/auth/crypto";

/**
 * Pipeline unggah S3 → Lambda → R2 (deployment/03-kontrak-web-aws.md §1–§3).
 * Aktif bila S3_ORIGINALS_BUCKET diisi. Tanpa itu (pnpm dev, E2E) jalur lama
 * /api/v1/upload tetap dipakai, jadi aplikasi jalan tanpa akun AWS.
 */

export const CONTRACT_VERSION = "1";

export type UploadKind = "image" | "audio" | "video" | "file";

export const KIND_RULES: Record<UploadKind, { mimes: string[]; max: number }> = {
  image: { mimes: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic"], max: 30 << 20 },
  audio: { mimes: ["audio/mpeg", "audio/wav", "audio/flac", "audio/aac", "audio/mp4", "audio/ogg"], max: 150 << 20 },
  video: { mimes: ["video/mp4", "video/quicktime", "video/webm"], max: 500 << 20 },
  file: { mimes: ["application/pdf", "application/zip", "model/gltf-binary"], max: 50 << 20 },
};

/** Variasi MIME dari browser yang artinya sama. */
const MIME_ALIAS: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "audio/mp3": "audio/mpeg",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/x-flac": "audio/flac",
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "application/x-zip-compressed": "application/zip",
};
export const normalizeMime = (m: string) => MIME_ALIAS[m.toLowerCase()] ?? m.toLowerCase();

export function pipelineEnabled() {
  return !!process.env.S3_ORIGINALS_BUCKET && !!process.env.AWS_UPLOAD_ACCESS_KEY_ID && !!process.env.AWS_UPLOAD_SECRET_ACCESS_KEY;
}

/** `a_` + 20 karakter base32 (huruf kecil a–z, 2–7), acak 100 bit. */
export function newAssetId() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return `a_${Array.from(bytes, (b) => alphabet[b & 31]).join("")}`;
}
export const isAssetId = (s: unknown): s is string => typeof s === "string" && /^a_[a-z2-7]{20}$/.test(s);

export const incomingKey = (userId: string, assetId: string) => `incoming/${userId}/${assetId}/source`;

export async function presignUpload(input: { userId: string; assetId: string; handle: string; kind: UploadKind; mime: string; watermark: boolean }) {
  const bucket = process.env.S3_ORIGINALS_BUCKET!;
  const region = process.env.AWS_REGION ?? "ap-southeast-1";
  const endpoint = process.env.S3_ENDPOINT?.replace(/\/$/, "");
  return presignPost(
    { accessKeyId: process.env.AWS_UPLOAD_ACCESS_KEY_ID!, secretAccessKey: process.env.AWS_UPLOAD_SECRET_ACCESS_KEY!, region },
    {
      // Lokal (MinIO): path-style. Produksi: virtual-host regional.
      url: endpoint ? `${endpoint}/${bucket}/` : `https://${bucket}.s3.${region}.amazonaws.com/`,
      bucket,
      key: incomingKey(input.userId, input.assetId),
      contentType: input.mime,
      maxBytes: KIND_RULES[input.kind].max,
      meta: { v: CONTRACT_VERSION, user: input.userId, asset: input.assetId, handle: input.handle, watermark: input.watermark ? "1" : "0", kind: input.kind },
      expiresSec: 600,
    },
  );
}

// ── Tanda tangan webhook (kontrak §3) ───────────────────────────────────────

async function hmacHex(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signPayload(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${await hmacHex(secret, `${t}.${body}`)}`;
}

/** Cocok dengan salah satu rahasia (rotasi: _NEXT) dan umur ≤ 300 detik. */
export async function verifySignature(header: string | null, body: string, secrets: (string | undefined)[], now = Date.now()) {
  const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header ?? "");
  if (!m) return false;
  if (Math.abs(now / 1000 - Number(m[1])) > 300) return false;
  for (const s of secrets) if (s && safeEqual(await hmacHex(s, `${m[1]}.${body}`), m[2])) return true;
  return false;
}

/** sha256 hex dari Lambda → base64url (format yang dikirim browser dan disimpan di media_assets). */
export function hexToB64url(hex: string) {
  const bytes = new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
