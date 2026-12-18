import { after } from "next/server";
import { z } from "zod";
import { clientKey } from "@/lib/ai/guard";
import { safeEqual, sha256 } from "@/lib/auth/crypto";
import { sendLoginCode, sendWelcome } from "@/lib/auth/email";
import { authMode, createSession, handle, HttpError } from "@/lib/auth/session";
import { verifyTurnstile } from "@/lib/auth/turnstile";
import { upsertUser } from "@/lib/auth/users";
import { db } from "@/lib/db/client";
import { perHour, perMinute } from "@/lib/ratelimit";

/**
 * Masuk dengan email (termasuk Gmail) memakai kode 6 digit.
 *   { email, turnstile }  → kirim kode
 *   { email, code }       → verifikasi, buat sesi
 * Kode disimpan sebagai hash, berlaku 10 menit, maksimal 5 percobaan.
 * Kirim kode butuh token Turnstile (bila TURNSTILE_SECRET_KEY diisi) dan
 * dibatasi 8/jam/IP secara global (dihitung dari email_codes.ip).
 */

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  code: z.string().regex(/^\d{6}$/).optional(),
  turnstile: z.string().max(2048).optional(),
});

const CODE_TTL_MIN = 10;
const RESEND_AFTER_SEC = 45;
const MAX_ATTEMPTS = 5;

export const POST = handle(async (req: Request) => {
  if (authMode() !== "live") throw new HttpError(503, "Login email belum diaktifkan.");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new HttpError(400, "Alamat email atau kodenya tidak valid.");
  const { email, code, turnstile } = parsed.data;
  const ip = clientKey(req);
  if (!(await perMinute("auth", ip))) throw new HttpError(429, "Terlalu banyak percobaan. Tunggu sebentar.");
  const sql = db();
  const pepper = process.env.AUTH_SECRET ?? process.env.GOOGLE_CLIENT_SECRET ?? "";

  if (!code) {
    if (!(await verifyTurnstile(turnstile, ip))) throw new HttpError(403, "Verifikasi anti-bot gagal. Muat ulang lalu coba lagi.");
    if (!(await perHour("email-ip", ip))) throw new HttpError(429, "Terlalu banyak permintaan kode. Coba lagi nanti.");
    const prev = (await sql.query(`select extract(epoch from now() - created_at) as age from email_codes where email = $1`, [email])) as { age: number }[];
    if (prev[0] && prev[0].age < RESEND_AFTER_SEC) throw new HttpError(429, `Tunggu ${Math.ceil(RESEND_AFTER_SEC - prev[0].age)} detik sebelum minta kode baru.`);

    const fresh = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
    await sql.query(
      `insert into email_codes (email, code_hash, expires_at, ip) values ($1, $2, now() + make_interval(mins => $3), $4)
       on conflict (email) do update set code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at, created_at = now(), ip = excluded.ip`,
      [email, await sha256(`${pepper}:${email}:${fresh}`), CODE_TTL_MIN, ip],
    );
    // Email yang belum punya akun menerima versi "kode daftar".
    const known = (await sql.query(`select exists (select 1 from users where email = $1) as yes`, [email])) as { yes: boolean }[];
    const { devCode } = await sendLoginCode(email, fresh, !known[0]?.yes);
    return Response.json({ sent: true, devCode });
  }

  const rows = (await sql.query(
    `update email_codes set attempts = attempts + 1 where email = $1 and expires_at > now() returning code_hash, attempts`,
    [email],
  )) as { code_hash: string; attempts: number }[];
  const row = rows[0];
  if (!row) throw new HttpError(400, "Kodenya sudah kedaluwarsa. Minta kode baru.");
  if (row.attempts > MAX_ATTEMPTS) throw new HttpError(429, "Terlalu banyak percobaan. Minta kode baru.");
  if (!safeEqual(row.code_hash, await sha256(`${pepper}:${email}:${code}`))) throw new HttpError(400, "Kodenya belum cocok. Cek lagi emailmu.");

  await sql.query(`delete from email_codes where email = $1`, [email]);
  const { userId, isNew } = await upsertUser({ provider: "email", providerAccountId: email, email, emailVerified: true });
  await createSession(userId, req.headers.get("user-agent"));
  if (isNew) after(() => sendWelcome(userId));
  return Response.json({ ok: true, isNew });
});
