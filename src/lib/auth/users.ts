import "server-only";
import { db } from "@/lib/db/client";
import { handleProblem } from "@/lib/core/handle";

/**
 * Menemukan atau membuat pengguna dari identitas penyedia login.
 * Urutan: akun penyedia yang sudah tertaut → email terverifikasi yang sama
 * (tautkan) → pengguna baru dengan handle unik.
 */

export interface Identity {
  provider: "google" | "email" | "phone";
  providerAccountId: string;
  /** kosong untuk login nomor HP */
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

const HUE_SEED = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;

export function handleBase(name: string | undefined, email: string) {
  const fromName = (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9.]/g, "");
  const fromEmail = email.split("@")[0].toLowerCase().replace(/\+.*$/, "").replace(/[^a-z0-9._]/g, "");
  let base = (fromName.length >= 3 ? fromName : fromEmail).replace(/[._]{2,}/g, ".").replace(/^[._]+|[._]+$/g, "");
  if (base.length < 3) base = `kreator${base}`;
  return base.slice(0, 24).replace(/[._]+$/, "");
}

export async function upsertUser(id: Identity): Promise<{ userId: string; isNew: boolean }> {
  const sql = db();
  const linked = (await sql.query(`select user_id from accounts where provider = $1 and provider_account_id = $2`, [id.provider, id.providerAccountId])) as { user_id: string }[];
  if (linked[0]) {
    // Segarkan foto profil Google bila pengguna belum menggantinya.
    if (id.picture) await sql.query(`update users set avatar_url = coalesce(avatar_url, $2) where id = $1`, [linked[0].user_id, id.picture]);
    return { userId: linked[0].user_id, isNew: false };
  }

  if (id.emailVerified) {
    const byEmail = (await sql.query(`select id from users where email = $1`, [id.email])) as { id: string }[];
    if (byEmail[0]) {
      await sql.query(`insert into accounts (provider, provider_account_id, user_id) values ($1, $2, $3) on conflict do nothing`, [id.provider, id.providerAccountId, byEmail[0].id]);
      await sql.query(`update users set email_verified = true, avatar_url = coalesce(avatar_url, $2) where id = $1`, [byEmail[0].id, id.picture ?? null]);
      return { userId: byEmail[0].id, isNew: false };
    }
  }

  let base = handleBase(id.name, id.email);
  // "admin", "zavora.fan": varian berangka pun tetap tertutup, jadi ganti dasarnya.
  if (handleProblem(base) === "reserved") base = `kreator${base.replace(/[^a-z0-9]/g, "").slice(0, 12)}`;
  const name = (id.name?.trim() || id.email.split("@")[0]).slice(0, 80);
  for (let attempt = 0; attempt < 8; attempt++) {
    const handle = attempt === 0 ? base : `${base}${Math.floor(10 + Math.random() * (attempt < 3 ? 90 : 9990))}`;
    // Nama rute/merek ("admin", "galaksi") tidak pernah diberikan otomatis.
    if (handleProblem(handle)) continue;
    // Handle yang sedang ditahan untuk pemilik lamanya (masa tahan ganti @) dilewati.
    const rows = (await sql.query(
      `insert into users (handle, name, email, email_verified, avatar_url, hue)
       select $1, $2, case when $3 = '' or exists (select 1 from users where email = $3) then null else $3 end, $4, $5, $6
       where not exists (select 1 from handle_history where handle = $1 and hold_until > now())
         and not exists (select 1 from reserved_handles where handle = $1)
       on conflict (handle) do nothing
       returning id`,
      [handle, name, id.email, id.emailVerified, id.picture ?? null, HUE_SEED(id.email || id.providerAccountId)],
    )) as { id: string }[];
    if (rows[0]) {
      await sql.query(`insert into accounts (provider, provider_account_id, user_id) values ($1, $2, $3)`, [id.provider, id.providerAccountId, rows[0].id]);
      return { userId: rows[0].id, isNew: true };
    }
  }
  throw new Error("Gagal membuat handle unik");
}
