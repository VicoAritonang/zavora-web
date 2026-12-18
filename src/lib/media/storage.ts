import "server-only";
import { signedFetch } from "@/lib/aws/sigv4";

/**
 * Penyimpanan objek media.
 *
 * Produksi (Cloudflare): bucket R2 lewat binding `MEDIA`.
 * Stack lokal (deployment/local): bucket MinIO lewat API S3 (MEDIA_S3_*), yaitu
 * tempat Lambda lokal menulis turunan.
 * Lokal tanpa stack (`next dev` / `next start`): folder temp OS (`zavora-media`),
 * supaya alur unggah bisa dicoba tanpa akun apa pun. Sengaja di luar folder
 * project: file baru di dalam project memicu reload dev server.
 *
 * Kunci memakai prefiks yang menentukan siapa boleh membacanya:
 *   pub/…   turunan yang boleh dilayani lewat /api/media (URL bertanda tangan)
 *   orig/…  bukti kepemilikan (S3 privat); TIDAK PERNAH dilayani
 */

export interface StoredObject {
  body: ReadableStream | Uint8Array;
  size: number;
  contentType: string;
}

interface R2ObjectLike {
  body: ReadableStream;
  size: number;
  range?: { offset?: number; length?: number; suffix?: number };
  httpMetadata?: { contentType?: string };
}
interface R2Like {
  put(key: string, value: ArrayBuffer | ReadableStream, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string, opts?: { range?: { offset: number; length?: number } }): Promise<R2ObjectLike | null>;
}

async function r2(): Promise<R2Like | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as unknown as { MEDIA?: R2Like };
    return env.MEDIA ?? null;
  } catch {
    return null;
  }
}

function s3Media() {
  const endpoint = process.env.MEDIA_S3_ENDPOINT;
  if (!endpoint) return null;
  return {
    url: (key: string) => `${endpoint.replace(/\/$/, "")}/${process.env.MEDIA_S3_BUCKET ?? "zavora-media"}/${key}`,
    creds: { accessKeyId: process.env.MEDIA_S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.MEDIA_S3_SECRET_ACCESS_KEY ?? "", region: process.env.AWS_REGION ?? "ap-southeast-1" },
  };
}

async function localPath(key: string) {
  const path = await import("node:path");
  const os = await import("node:os");
  const safe = key.split("/").filter((p) => p && p !== "." && p !== "..").join(path.sep);
  return path.join(process.env.ZAVORA_MEDIA_DIR ?? path.join(os.tmpdir(), "zavora-media"), safe);
}

export async function putObject(key: string, data: ArrayBuffer, contentType: string) {
  const bucket = await r2();
  if (bucket) {
    await bucket.put(key, data, { httpMetadata: { contentType } });
    return;
  }
  const fs = await import("node:fs/promises");
  const p = await localPath(key);
  await fs.mkdir((await import("node:path")).dirname(p), { recursive: true });
  await fs.writeFile(p, new Uint8Array(data));
  await fs.writeFile(`${p}.type`, contentType);
}

/**
 * Baca objek (opsional sebagian, untuk Range audio/video). Di R2 cukup SATU
 * operasi get(): objeknya sudah membawa ukuran total dan Content-Type, jadi
 * tidak perlu head() lebih dulu (satu operasi Class B per tampilan, bukan dua).
 */
export async function getObject(key: string, range?: { offset: number; length?: number }): Promise<(StoredObject & { total: number }) | null> {
  const bucket = await r2();
  if (bucket) {
    const obj = await bucket.get(key, range ? { range } : undefined);
    if (!obj) return null;
    // Rentang di luar ukuran objek: kembalikan utuh (klien media menanganinya).
    const size = range ? Math.max(0, Math.min(range.length ?? obj.size - range.offset, obj.size - range.offset)) : obj.size;
    return { body: obj.body, size, total: obj.size, contentType: obj.httpMetadata?.contentType ?? "application/octet-stream" };
  }

  const s3 = s3Media();
  if (s3) {
    const headers: Record<string, string> = range ? { range: `bytes=${range.offset}-${range.length !== undefined ? range.offset + range.length - 1 : ""}` } : {};
    const res = await signedFetch(s3.creds, s3.url(key), { headers });
    if (res.status === 404 || res.status === 403 || !res.body) return null;
    if (!res.ok) throw new Error(`media ${res.status}`);
    const size = Number(res.headers.get("content-length") ?? 0);
    const total = Number(res.headers.get("content-range")?.split("/")[1] ?? size);
    return { body: res.body, size, total, contentType: res.headers.get("content-type") ?? "application/octet-stream" };
  }

  try {
    const fs = await import("node:fs/promises");
    const p = await localPath(key);
    const buf = await fs.readFile(p);
    const contentType = await fs.readFile(`${p}.type`, "utf8").catch(() => "application/octet-stream");
    const part = range ? buf.subarray(range.offset, range.length ? range.offset + range.length : undefined) : buf;
    return { body: new Uint8Array(part), size: part.byteLength, total: buf.byteLength, contentType };
  } catch {
    return null;
  }
}

/** Isi teks kecil (playlist HLS). */
export async function getText(key: string): Promise<string | null> {
  const obj = await getObject(key);
  if (!obj) return null;
  return obj.body instanceof Uint8Array ? new TextDecoder().decode(obj.body) : new Response(obj.body).text();
}
