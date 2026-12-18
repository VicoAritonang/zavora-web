import "server-only";
import { appSecret, hmac, safeEqual } from "@/lib/auth/crypto";

/**
 * URL media bertanda tangan dan berumur pendek.
 *
 * Kedaluwarsa dibulatkan ke jendela 1 jam (berlaku 1–2 jam), jadi URL yang
 * sama dipakai ulang selama satu jam: cache browser & CDN tetap efektif,
 * sementara tautan yang disalin keluar mati dengan sendirinya.
 */

const WINDOW_SEC = 3600;

export async function signMedia(key: string, now = Date.now()) {
  const e = (Math.floor(now / 1000 / WINDOW_SEC) + 2) * WINDOW_SEC;
  const s = (await hmac(appSecret(), `${key}|${e}`)).slice(0, 32);
  return `/api/media/${key}?e=${e}&s=${s}`;
}

export async function verifyMedia(key: string, e: string | null, s: string | null) {
  if (!e || !s || !/^\d+$/.test(e)) return false;
  if (Number(e) * 1000 < Date.now()) return false;
  const want = (await hmac(appSecret(), `${key}|${e}`)).slice(0, 32);
  return safeEqual(want, s);
}
