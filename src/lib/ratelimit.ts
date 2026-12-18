import "server-only";
import { rateLimit as isolateLimit } from "@/lib/ai/guard";
import { db, hasDb } from "@/lib/db/client";

/**
 * Rate limit global (rencana P0-3). Tiga lapis, dari yang termurah:
 *
 *  1. Memori isolate (guard.ts): meredam lonjakan dari satu klien di satu isolate.
 *  2. Batas per menit: binding Rate Limiting Workers (`ratelimits` di
 *     wrangler.jsonc), berlaku untuk semua isolate di satu lokasi Cloudflare.
 *  3. Batas per jam: dihitung dari baris yang memang sudah ada (uploads,
 *     karya, reports, email_codes, otp_requests). Pasti global, tanpa
 *     penyimpanan tambahan, dan setiap query memakai indeks.
 */

interface RateLimiter {
  limit(opts: { key: string }): Promise<{ success: boolean }>;
}

/** Nama binding di wrangler.jsonc → batas yang sama untuk lapis isolate. */
const MINUTE = {
  act: { binding: "RL_ACT", limit: 120 },
  comment: { binding: "RL_COMMENT", limit: 10 },
  auth: { binding: "RL_AUTH", limit: 10 },
  ai: { binding: "RL_AI", limit: 10 },
} as const;

async function binding(name: string): Promise<RateLimiter | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as unknown as Record<string, RateLimiter | undefined>;
    return env[name] ?? null;
  } catch {
    return null;
  }
}

/** Benar bila permintaan boleh lanjut. */
export async function perMinute(kind: keyof typeof MINUTE, key: string): Promise<boolean> {
  const rule = MINUTE[kind];
  if (!isolateLimit(`${kind}:${key}`, rule.limit, 60_000)) return false;
  const rl = await binding(rule.binding);
  if (!rl) return true;
  try {
    return (await rl.limit({ key: `${kind}:${key}` })).success;
  } catch {
    // Binding bermasalah tidak boleh mematikan aksi pengguna.
    return true;
  }
}

const HOURLY = {
  upload: { sql: `select count(*)::int as n from uploads where user_id = $1 and created_at > now() - interval '1 hour'`, limit: 40 },
  karya: { sql: `select count(*)::int as n from karya where owner_id = $1 and created_at > now() - interval '1 hour'`, limit: 20 },
  report: { sql: `select count(*)::int as n from reports where reporter_id = $1 and created_at > now() - interval '1 hour'`, limit: 10 },
  "email-ip": { sql: `select count(*)::int as n from email_codes where ip = $1 and created_at > now() - interval '1 hour'`, limit: 8 },
  "otp-address": { sql: `select count(*)::int as n from otp_requests where address = $1 and created_at > now() - interval '1 hour'`, limit: 3 },
  "otp-ip": { sql: `select count(*)::int as n from otp_requests where ip = $1 and created_at > now() - interval '1 hour'`, limit: 10 },
} as const;

export async function perHour(kind: keyof typeof HOURLY, key: string): Promise<boolean> {
  const rule = HOURLY[kind];
  if (!isolateLimit(`${kind}:${key}`, rule.limit, 3_600_000)) return false;
  if (!hasDb()) return true;
  const rows = (await db().query(rule.sql, [key])) as { n: number }[];
  return (rows[0]?.n ?? 0) < rule.limit;
}
