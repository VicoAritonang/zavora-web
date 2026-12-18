import { z } from "zod";
import { clientKey } from "@/lib/ai/guard";
import { randomToken, safeEqual, sha256 } from "@/lib/auth/crypto";
import { normalizePhone, otpProvider } from "@/lib/auth/otp";
import { authMode, createSession, handle, HttpError } from "@/lib/auth/session";
import { verifyTurnstile } from "@/lib/auth/turnstile";
import { upsertUser } from "@/lib/auth/users";
import { db } from "@/lib/db/client";
import { perHour, perMinute } from "@/lib/ratelimit";

/**
 * Masuk dengan nomor HP lewat penyedia OTP (kontrak §6).
 *   { action: "send", phone, channel, turnstile } → { requestId }
 *   { action: "verify", requestId, code }         → sesi
 * Turnstile wajib sebelum kirim. Batas: 3 kirim/jam/nomor, 10/jam/IP.
 */

const Send = z.object({ action: z.literal("send"), phone: z.string().max(30), channel: z.enum(["sms", "whatsapp"]).default("whatsapp"), turnstile: z.string().max(2048).optional() });
const Verify = z.object({ action: z.literal("verify"), requestId: z.string().max(80), code: z.string().regex(/^\d{4,8}$/) });
const Body = z.discriminatedUnion("action", [Send, Verify]);

const TTL_MIN = 10;
const MAX_ATTEMPTS = 5;

export const POST = handle(async (req: Request) => {
  const provider = otpProvider();
  if (authMode() !== "live" || !provider) throw new HttpError(503, "Masuk dengan nomor HP belum diaktifkan.");
  const ip = clientKey(req);
  if (!(await perMinute("auth", ip))) throw new HttpError(429, "Terlalu banyak percobaan. Tunggu sebentar.");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new HttpError(400, "Data yang dikirim tidak valid.");
  const b = parsed.data;
  const sql = db();
  const pepper = process.env.AUTH_SECRET ?? "";

  if (b.action === "send") {
    const phone = normalizePhone(b.phone);
    if (!phone) throw new HttpError(400, "Nomor HP belum benar. Contoh: 0812 3456 7890.");
    if (!(await verifyTurnstile(b.turnstile, ip))) throw new HttpError(403, "Verifikasi anti-bot gagal. Muat ulang lalu coba lagi.");
    if (!(await perHour("otp-address", phone)) || !(await perHour("otp-ip", ip))) throw new HttpError(429, "Terlalu banyak permintaan kode. Coba lagi dalam satu jam.");
    const sent = await provider.send({ channel: b.channel, address: phone }, "id");
    const id = randomToken(18);
    await sql.query(
      `insert into otp_requests (id, channel, address, ip, provider, code_hash, expires_at) values ($1, $2, $3, $4, $5, $6, now() + make_interval(mins => $7))`,
      [id, b.channel, phone, ip, `${provider.name}:${sent.requestId}`, sent.devCode ? await sha256(`${pepper}:${id}:${sent.devCode}`) : null, TTL_MIN],
    );
    return Response.json({ requestId: id, devCode: sent.devCode }, { headers: { "cache-control": "private, no-store" } });
  }

  const rows = (await sql.query(
    `update otp_requests set attempts = attempts + 1 where id = $1 and verified_at is null and expires_at > now() returning address, provider, code_hash, attempts`,
    [b.requestId],
  )) as { address: string; provider: string; code_hash: string | null; attempts: number }[];
  const r = rows[0];
  if (!r) throw new HttpError(400, "Kodenya sudah kedaluwarsa. Minta kode baru.");
  if (r.attempts > MAX_ATTEMPTS) throw new HttpError(429, "Terlalu banyak percobaan. Minta kode baru.");
  const [name, providerRequestId] = [r.provider.slice(0, r.provider.indexOf(":")), r.provider.slice(r.provider.indexOf(":") + 1)];
  const result = r.code_hash ? (safeEqual(r.code_hash, await sha256(`${pepper}:${b.requestId}:${b.code}`)) ? "ok" : "salah") : name === provider.name ? await provider.verify(providerRequestId, b.code, r.address) : "kedaluwarsa";
  if (result === "salah") throw new HttpError(400, "Kodenya belum cocok.");
  if (result === "kedaluwarsa") throw new HttpError(400, "Kodenya sudah kedaluwarsa. Minta kode baru.");
  if (result === "terlalu-sering") throw new HttpError(429, "Terlalu banyak percobaan. Minta kode baru.");

  await sql.query(`update otp_requests set verified_at = now() where id = $1`, [b.requestId]);
  const { userId, isNew } = await upsertUser({ provider: "phone", providerAccountId: r.address, email: "", emailVerified: false, name: `Kreator ${r.address.slice(-4)}` });
  await createSession(userId, req.headers.get("user-agent"));
  return Response.json({ ok: true, isNew });
});
