import { base64url, fromBase64url, hmac, safeEqual } from "@/lib/auth/crypto";
import type { Ident, Peran } from "./protocol";

/**
 * Tiket masuk rumah Studio Hours: siapa kamu dan peranmu di rumah itu,
 * ditandatangani HMAC oleh route API (yang membaca database). Worker dan
 * Durable Object cukup memverifikasi tanda tangan tanpa membuka database
 * di setiap pesan. Berlaku singkat; klien meminta tiket baru tiap masuk.
 */

export const TIKET_MS = 6 * 60 * 60_000;

interface Isi {
  r: string;
  h: string;
  n: string;
  p: Peran;
  e: number;
}

const enc = (s: string) => base64url(new TextEncoder().encode(s));
const dec = (s: string) => new TextDecoder().decode(fromBase64url(s));

export async function buatTiket(secret: string, room: string, ident: Ident, now = Date.now()) {
  const body = enc(JSON.stringify({ r: room, h: ident.handle, n: ident.name, p: ident.peran, e: now + TIKET_MS } satisfies Isi));
  return `${body}.${await hmac(secret, `rumah:${body}`)}`;
}

/** Ident bila tiket sah, untuk ruang ini, dan belum kedaluwarsa. */
export async function bacaTiket(secret: string, token: string | null, room: string, now = Date.now()): Promise<Ident | null> {
  if (!token || token.length > 600) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  if (!safeEqual(sig, await hmac(secret, `rumah:${body}`))) return null;
  try {
    const v = JSON.parse(dec(body)) as Isi;
    if (v.r !== room || typeof v.e !== "number" || v.e < now) return null;
    if (v.p !== "tuan" && v.p !== "anggota" && v.p !== "ketuk") return null;
    return { handle: String(v.h).slice(0, 40), name: String(v.n).slice(0, 40), peran: v.p };
  } catch {
    return null;
  }
}

/** Rahasia penanda tiket. Mode demo lokal (tanpa rahasia) memakai kunci pengembangan. */
export function rahasiaTiket(env: { AUTH_SECRET?: string; GOOGLE_CLIENT_SECRET?: string; ZAVORA_AUTH?: string; NODE_ENV?: string }) {
  const s = env.AUTH_SECRET || env.GOOGLE_CLIENT_SECRET;
  if (s) return s;
  if (env.ZAVORA_AUTH === "demo" || env.NODE_ENV !== "production") return "zavora-studio-dev-only";
  return null;
}
