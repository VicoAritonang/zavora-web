/**
 * AWS Signature Version 4 dengan Web Crypto, tanpa SDK AWS: bundel Worker
 * tetap kecil dan kode yang sama jalan di Node dan Cloudflare Workers.
 *
 *  - presignPost: presigned POST (unggah langsung dari browser ke S3)
 *  - signedFetch: permintaan bertanda tangan biasa (penyaji media `next dev`
 *    membaca R2/MinIO lewat API S3; Worker memanggil Lambda zavora-jobs)
 */

const enc = new TextEncoder();

async function hmac(key: Uint8Array | string, data: string) {
  const raw = typeof key === "string" ? enc.encode(key) : key;
  const k = await crypto.subtle.importKey("raw", raw as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const sha256hex = async (s: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))));

export interface AwsCreds {
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

/** "20261125T101000Z" dan "20261125". */
export function amzDates(now: Date) {
  const amz = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return { amz, day: amz.slice(0, 8) };
}

async function signingKey(secret: string, day: string, region: string, service: string) {
  const kDate = await hmac(`AWS4${secret}`, day);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, service);
  return hmac(kService, "aws4_request");
}

export interface PresignPostInput {
  /** URL bucket, diakhiri "/" (virtual-host S3 atau path-style untuk MinIO) */
  url: string;
  bucket: string;
  key: string;
  contentType: string;
  maxBytes: number;
  /** x-amz-meta-* tanpa prefiks; semuanya dikunci "eq" di policy */
  meta: Record<string, string>;
  expiresSec: number;
  now?: Date;
}

/**
 * Policy hanya mengizinkan SATU kunci, satu Content-Type, dan rentang ukuran:
 * browser tidak bisa mengganti tujuan, jenis, atau metadata pemilik.
 */
export async function presignPost(creds: AwsCreds, input: PresignPostInput) {
  const now = input.now ?? new Date();
  const { amz, day } = amzDates(now);
  const credential = `${creds.accessKeyId}/${day}/${creds.region}/s3/aws4_request`;
  const metaFields = Object.fromEntries(Object.entries(input.meta).map(([k, v]) => [`x-amz-meta-${k}`, v]));
  const fields: Record<string, string> = {
    key: input.key,
    "Content-Type": input.contentType,
    ...metaFields,
    "x-amz-algorithm": "AWS4-HMAC-SHA256",
    "x-amz-credential": credential,
    "x-amz-date": amz,
  };
  const expiration = new Date(now.getTime() + input.expiresSec * 1000).toISOString();
  const policy = {
    expiration,
    conditions: [{ bucket: input.bucket }, ["content-length-range", 1, input.maxBytes], ...Object.entries(fields).map(([k, v]) => ({ [k]: v }))],
  };
  const policyB64 = btoa(String.fromCharCode(...enc.encode(JSON.stringify(policy))));
  const signature = hex(await hmac(await signingKey(creds.secretAccessKey, day, creds.region, "s3"), policyB64));
  return { url: input.url, fields: { ...fields, policy: policyB64, "x-amz-signature": signature } as Record<string, string>, expiresAt: expiration.replace(/\.\d{3}Z$/, "Z") };
}

const uriEncode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export interface SignInit {
  method?: string;
  headers?: Record<string, string>;
  /** layanan AWS ("s3", "lambda", …), bawaan "s3" */
  service?: string;
  /** body teks; hash-nya ikut ditandatangani (wajib untuk layanan selain S3) */
  body?: string;
  now?: Date;
}

/** Header bertanda tangan SigV4 (tanpa `host`, yang diisi fetch sendiri). Dipisah supaya bisa diuji tanpa jaringan. */
export async function signRequest(creds: AwsCreds, url: string, init: SignInit = {}) {
  const u = new URL(url);
  const method = init.method ?? "GET";
  const service = init.service ?? "s3";
  const { amz, day } = amzDates(init.now ?? new Date());
  // S3 menerima payload tak bertanda tangan (cukup untuk GET/HEAD media); layanan lain tidak.
  const payloadHash = init.body === undefined && service === "s3" ? "UNSIGNED-PAYLOAD" : await sha256hex(init.body ?? "");
  // x-amz-content-sha256 ikut di semua layanan, sama seperti SDK AWS (diuji di sigv4.test.ts).
  const headers: Record<string, string> = { ...Object.fromEntries(Object.entries(init.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v])), host: u.host, "x-amz-date": amz, "x-amz-content-sha256": payloadHash };
  const names = Object.keys(headers).sort();
  const canonicalQuery = [...u.searchParams].map(([k, v]) => `${uriEncode(k)}=${uriEncode(v)}`).sort().join("&");
  const path = u.pathname.split("/").map((p) => uriEncode(decodeURIComponent(p))).join("/");
  const canonical = [method, path, canonicalQuery, names.map((n) => `${n}:${headers[n].trim()}\n`).join(""), names.join(";"), payloadHash].join("\n");
  const scope = `${day}/${creds.region}/${service}/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amz, scope, await sha256hex(canonical)].join("\n");
  const sig = hex(await hmac(await signingKey(creds.secretAccessKey, day, creds.region, service), toSign));
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${sig}`;
  delete headers.host;
  return headers;
}

/** fetch() bertanda tangan SigV4. */
export async function signedFetch(creds: AwsCreds, url: string, init: SignInit & { signal?: AbortSignal } = {}) {
  const headers = await signRequest(creds, url, init);
  return fetch(url, { method: init.method ?? "GET", headers, body: init.body, signal: init.signal });
}
