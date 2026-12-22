import { normalizeSocial, SOCIAL, SOCIAL_ORDER } from "@/lib/core/social";
import type { SocialPlatform } from "@/lib/core/types";

/** Mengenali platform dari alamat yang ditempel. Dipakai klien dan server. */

/** Satu kolom untuk semua: URL apa saja → platform + URL baku. Yang tidak dikenal menjadi "situs". */
export function kenali(raw: string): { platform: SocialPlatform; url: string } | null {
  const input = raw.trim();
  // harus berupa alamat; "@nama" bisa milik platform mana saja (editor yang menanyakan)
  if (!/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(input)) return null;
  const alamat = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  for (const p of SOCIAL_ORDER) {
    if (p === "website") continue;
    const url = normalizeSocial(p, alamat);
    if (url) return { platform: p, url: buangPelacak(url) };
  }
  const url = normalizeSocial("website", alamat);
  if (!url) return null;
  // Domain platform yang dikenal tetapi tanpa akun ("instagram.com") bukan situs pribadi.
  const host = new URL(url).hostname;
  if (SOCIAL_ORDER.some((p) => SOCIAL[p].hosts.includes(host))) return null;
  return { platform: "website", url: buangPelacak(url) };
}

/** igsh, si, utm_* dan sejenisnya: pelacak berbagi, bukan bagian alamat. */
export function buangPelacak(raw: string): string {
  const u = new URL(raw);
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|igsh|igshid|si$|fbclid|gclid|_r$|_t$|is_from_webapp|sender_device|feature$|ref$|s$|t$|mibextid|xmt)/.test(k)) u.searchParams.delete(k);
  u.hash = "";
  return u.toString();
}
