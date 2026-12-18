import "server-only";
import { cookies } from "next/headers";
import { db, hasDb } from "@/lib/db/client";
import { logRequest } from "@/lib/log";
import { randomToken, sha256 } from "./crypto";

/**
 * Sesi berbasis cookie httpOnly. Token acak 256-bit dikirim ke browser,
 * database hanya menyimpan sha256-nya, jadi bocornya tabel sesi tidak
 * memberi akses. Masa berlaku 30 hari, diperpanjang otomatis saat dipakai.
 */

export const SESSION_COOKIE = "zv_session";
const TTL_DAYS = 30;
const RENEW_BEFORE_DAYS = 15;
const DAY = 86_400_000;

export interface SessionUser {
  id: string;
  handle: string;
  name: string;
  email: string | null;
  avatar: string | null;
  role: "kreator" | "penikmat" | "keduanya" | "mulai";
  crafts: string[];
  goals: string[];
  city: string | null;
  bio: string;
  hue: number;
  links: Record<string, string>;
  protection: { watermark: boolean; allowDownload: boolean; aiTraining: boolean };
  onboarded: boolean;
  createdAt: string;
}

/** Login sungguhan aktif bila Google dan database tersedia (tes memaksa demo). */
export function authMode(): "live" | "demo" {
  if (process.env.ZAVORA_AUTH === "demo") return "demo";
  return hasDb() && !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET ? "live" : "demo";
}

const cookieOpts = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export async function createSession(userId: string, userAgent: string | null) {
  const token = randomToken(32);
  const id = await sha256(token);
  const expires = new Date(Date.now() + TTL_DAYS * DAY);
  await db().query(`insert into sessions (id, user_id, expires_at, user_agent) values ($1, $2, $3, $4)`, [id, userId, expires.toISOString(), userAgent?.slice(0, 300) ?? null]);
  (await cookies()).set(SESSION_COOKIE, token, cookieOpts(TTL_DAYS * 86_400));
}

const SESSION_USER_COLS = `u.id, u.handle::text as handle, u.name, u.email::text as email, u.avatar_url as avatar, u.role, u.crafts, u.goals,
  u.city, u.bio, u.hue, u.links, u.protection, (u.onboarded_at is not null) as onboarded, u.created_at as "createdAt"`;

/** Pengguna dari cookie sesi, atau null. Dipanggil di route handler (bukan di halaman statis). */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!hasDb()) return null;
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const id = await sha256(token);
  const rows = (await db().query(
    `select ${SESSION_USER_COLS}, s.expires_at
     from sessions s join users u on u.id = s.user_id
     where s.id = $1 and s.expires_at > now()`,
    [id],
  )) as (SessionUser & { expires_at: string })[];
  const row = rows[0];
  if (!row) return null;
  const { expires_at, ...user } = row;
  // Perpanjang sesi yang aktif (sliding): satu tulis tiap ±15 hari, bukan tiap request.
  if (new Date(expires_at).getTime() - Date.now() < RENEW_BEFORE_DAYS * DAY) {
    const next = new Date(Date.now() + TTL_DAYS * DAY);
    await db().query(`update sessions set expires_at = $2, last_seen_at = now() where id = $1`, [id, next.toISOString()]);
    try {
      jar.set(SESSION_COOKIE, token, cookieOpts(TTL_DAYS * 86_400));
    } catch {}
  }
  return user;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token && hasDb()) await db().query(`delete from sessions where id = $1`, [await sha256(token)]);
  jar.set(SESSION_COOKIE, "", cookieOpts(0));
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Masuk dulu untuk melakukan ini.");
  return user;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Bungkus route handler: HttpError → JSON dengan status yang sesuai, plus satu baris log (lib/log.ts). */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    const t0 = Date.now();
    const req = args[0] instanceof Request ? args[0] : undefined;
    const res = await run(fn, args);
    logRequest(req, res.status, Date.now() - t0);
    return res;
  };
}

async function run<A extends unknown[]>(fn: (...args: A) => Promise<Response>, args: A) {
  try {
    return await fn(...args);
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof Error && e.name === "ZodError") return Response.json({ error: "Data yang dikirim tidak valid." }, { status: 400 });
    // 23503: foreign key (yang dirujuk tidak ada)
    if ((e as { code?: string }).code === "23503") return Response.json({ error: "Tidak ditemukan." }, { status: 404 });
    console.error("[api]", e);
    return Response.json({ error: "Ada yang salah di server. Coba lagi sebentar." }, { status: 500 });
  }
}
