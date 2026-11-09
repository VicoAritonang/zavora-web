import type { SocialLinks, SocialPlatform } from "./types";

interface PlatformSpec {
  label: string;
  /** domain resmi; tautan ke domain lain ditolak */
  hosts: string[];
  fromHandle: (handle: string) => string;
  placeholder: string;
}

export const SOCIAL: Record<SocialPlatform, PlatformSpec> = {
  spotify: { label: "Spotify", hosts: ["open.spotify.com"], fromHandle: (h) => `https://open.spotify.com/user/${h}`, placeholder: "open.spotify.com/artist/..." },
  youtube: { label: "YouTube", hosts: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"], fromHandle: (h) => `https://www.youtube.com/@${h}`, placeholder: "@namakanal" },
  instagram: { label: "Instagram", hosts: ["instagram.com", "www.instagram.com"], fromHandle: (h) => `https://www.instagram.com/${h}`, placeholder: "@namaakun" },
  tiktok: { label: "TikTok", hosts: ["tiktok.com", "www.tiktok.com", "vm.tiktok.com"], fromHandle: (h) => `https://www.tiktok.com/@${h}`, placeholder: "@namaakun" },
};

export const SOCIAL_ORDER: SocialPlatform[] = ["spotify", "youtube", "instagram", "tiktok"];

/** Terima URL lengkap, URL tanpa skema, atau @handle. null bila bukan tautan platform itu. */
export function normalizeSocial(platform: SocialPlatform, raw: string): string | null {
  const spec = SOCIAL[platform];
  const input = raw.trim();
  if (!input) return null;
  const handle = input.match(/^@?([\w.-]{2,40})$/);
  if (handle && !handle[1].includes(".com")) return spec.fromHandle(handle[1]);
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!spec.hosts.includes(url.hostname.toLowerCase())) return null;
  if (url.pathname.length < 2) return null;
  url.protocol = "https:";
  return url.toString();
}

/** Hanya tautan yang lolos validasi yang boleh jadi href. */
export function safeSocialLinks(links: SocialLinks | undefined): [SocialPlatform, string][] {
  if (!links) return [];
  const out: [SocialPlatform, string][] = [];
  for (const p of SOCIAL_ORDER) {
    const url = links[p] ? normalizeSocial(p, links[p]) : null;
    if (url) out.push([p, url]);
  }
  return out;
}
