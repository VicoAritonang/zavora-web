import { safeLinkUrl } from "./links";
import type { SocialLinks, SocialPlatform } from "./types";

export type SocialGroup = "musik" | "video" | "sosial" | "portofolio" | "dukungan" | "web";

interface PlatformSpec {
  label: string;
  group: SocialGroup;
  /** domain resmi; tautan ke domain lain ditolak. Kosong = situs apa pun (http/https). */
  hosts: string[];
  fromHandle?: (handle: string) => string;
  placeholder: string;
  /** warna merek untuk ubin profil; teks di atasnya selalu putih */
  color: string;
}

export const SOCIAL: Record<SocialPlatform, PlatformSpec> = {
  spotify: { label: "Spotify", group: "musik", color: "#1DB954", hosts: ["open.spotify.com"], fromHandle: (h) => `https://open.spotify.com/user/${h}`, placeholder: "open.spotify.com/artist/..." },
  applemusic: { label: "Apple Music", group: "musik", color: "#FA243C", hosts: ["music.apple.com"], placeholder: "music.apple.com/id/artist/..." },
  soundcloud: { label: "SoundCloud", group: "musik", color: "#FF5500", hosts: ["soundcloud.com", "www.soundcloud.com", "m.soundcloud.com", "on.soundcloud.com"], fromHandle: (h) => `https://soundcloud.com/${h}`, placeholder: "@namaakun" },
  bandcamp: { label: "Bandcamp", group: "musik", color: "#1DA0C3", hosts: [], placeholder: "namamu.bandcamp.com" },
  youtube: { label: "YouTube", group: "video", color: "#FF0033", hosts: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"], fromHandle: (h) => `https://www.youtube.com/@${h}`, placeholder: "@namakanal" },
  tiktok: { label: "TikTok", group: "video", color: "#111111", hosts: ["tiktok.com", "www.tiktok.com", "vm.tiktok.com"], fromHandle: (h) => `https://www.tiktok.com/@${h}`, placeholder: "@namaakun" },
  twitch: { label: "Twitch", group: "video", color: "#9146FF", hosts: ["twitch.tv", "www.twitch.tv", "m.twitch.tv"], fromHandle: (h) => `https://www.twitch.tv/${h}`, placeholder: "@namakanal" },
  instagram: { label: "Instagram", group: "sosial", color: "#E1306C", hosts: ["instagram.com", "www.instagram.com"], fromHandle: (h) => `https://www.instagram.com/${h}`, placeholder: "@namaakun" },
  facebook: { label: "Facebook", group: "sosial", color: "#0866FF", hosts: ["facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.com"], fromHandle: (h) => `https://www.facebook.com/${h}`, placeholder: "facebook.com/namahalaman" },
  x: { label: "X", group: "sosial", color: "#111111", hosts: ["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"], fromHandle: (h) => `https://x.com/${h}`, placeholder: "@namaakun" },
  threads: { label: "Threads", group: "sosial", color: "#111111", hosts: ["threads.net", "www.threads.net", "threads.com", "www.threads.com"], fromHandle: (h) => `https://www.threads.net/@${h}`, placeholder: "@namaakun" },
  linkedin: { label: "LinkedIn", group: "portofolio", color: "#0A66C2", hosts: ["linkedin.com", "www.linkedin.com", "id.linkedin.com"], fromHandle: (h) => `https://www.linkedin.com/in/${h}`, placeholder: "linkedin.com/in/nama" },
  behance: { label: "Behance", group: "portofolio", color: "#1769FF", hosts: ["behance.net", "www.behance.net"], fromHandle: (h) => `https://www.behance.net/${h}`, placeholder: "@namaakun" },
  dribbble: { label: "Dribbble", group: "portofolio", color: "#EA4C89", hosts: ["dribbble.com", "www.dribbble.com"], fromHandle: (h) => `https://dribbble.com/${h}`, placeholder: "@namaakun" },
  pinterest: { label: "Pinterest", group: "portofolio", color: "#E60023", hosts: ["pinterest.com", "www.pinterest.com", "id.pinterest.com", "pin.it"], fromHandle: (h) => `https://www.pinterest.com/${h}`, placeholder: "@namaakun" },
  github: { label: "GitHub", group: "portofolio", color: "#24292F", hosts: ["github.com", "www.github.com"], fromHandle: (h) => `https://github.com/${h}`, placeholder: "@namaakun" },
  karyakarsa: { label: "KaryaKarsa", group: "dukungan", color: "#7B3FE4", hosts: ["karyakarsa.com", "www.karyakarsa.com"], fromHandle: (h) => `https://karyakarsa.com/${h}`, placeholder: "@namaakun" },
  saweria: { label: "Saweria", group: "dukungan", color: "#E9A21A", hosts: ["saweria.co", "www.saweria.co"], fromHandle: (h) => `https://saweria.co/${h}`, placeholder: "@namaakun" },
  trakteer: { label: "Trakteer", group: "dukungan", color: "#BE1E2D", hosts: ["trakteer.id", "www.trakteer.id"], fromHandle: (h) => `https://trakteer.id/${h}`, placeholder: "@namaakun" },
  website: { label: "Situs", group: "web", color: "#6B35FF", hosts: [], placeholder: "namamu.com" },
};

/** Urutan tampil; empat platform awal (Spotify, YouTube, Instagram, TikTok) tetap pada urutan lamanya. */
export const SOCIAL_ORDER: SocialPlatform[] = ["spotify", "applemusic", "soundcloud", "bandcamp", "youtube", "instagram", "tiktok", "twitch", "facebook", "x", "threads", "linkedin", "behance", "dribbble", "pinterest", "github", "karyakarsa", "saweria", "trakteer", "website"];

export const SOCIAL_GROUPS: { id: SocialGroup; label: string }[] = [
  { id: "musik", label: "Musik" },
  { id: "video", label: "Video & siaran" },
  { id: "sosial", label: "Media sosial" },
  { id: "portofolio", label: "Portofolio & kerja" },
  { id: "dukungan", label: "Dukungan" },
  { id: "web", label: "Situs sendiri" },
];

export const isSocialPlatform = (p: unknown): p is SocialPlatform => typeof p === "string" && p in SOCIAL;

/** Terima URL lengkap, URL tanpa skema, atau @handle. null bila bukan tautan platform itu. */
export function normalizeSocial(platform: SocialPlatform, raw: string): string | null {
  const spec = SOCIAL[platform];
  const input = raw.trim();
  if (!input) return null;
  const handle = input.match(/^@?([\w.-]{2,40})$/);
  if (handle && spec.fromHandle && !/\.(com|net|co|id|tv|it)$/i.test(handle[1])) return spec.fromHandle(handle[1]);
  if (!spec.hosts.length) {
    // situs sendiri / Bandcamp: domain apa pun yang aman
    const url = safeLinkUrl(input);
    if (!url) return null;
    if (platform === "bandcamp" && !new URL(url).hostname.endsWith(".bandcamp.com")) return null;
    return url.replace(/^http:/, "https:");
  }
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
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

/** Nama akun singkat untuk label ubin ("@dita", "dita.bandcamp.com"). */
export function socialHandle(platform: SocialPlatform, url: string): string {
  try {
    const u = new URL(url);
    if (!SOCIAL[platform].hosts.length) return u.hostname.replace(/^www\./, "");
    const seg = u.pathname.split("/").filter(Boolean);
    if (platform === "spotify" || platform === "applemusic") return seg.includes("artist") ? "Artis" : seg.includes("playlist") ? "Playlist" : seg.includes("album") ? "Album" : "Profil";
    if (platform === "linkedin") return seg[1] ? seg[1] : "Profil";
    if (platform === "youtube" && (u.hostname === "youtu.be" || seg[0] === "watch" || seg[0] === "shorts")) return "Video";
    const first = seg[0] ?? "";
    if (!first) return "Profil";
    return first.startsWith("@") ? first : `@${first}`;
  } catch {
    return "";
  }
}

export interface Embed {
  src: string;
  title: string;
  /** tinggi bawaan pemutar (px) */
  height: number;
  /** pemutar video berbentuk 16:9 */
  video?: boolean;
}

/**
 * Pemutar resmi yang boleh ditanam di profil (Spotify, YouTube, SoundCloud,
 * Apple Music). Hanya dari URL yang sudah dinormalisasi; tidak ada pemutar
 * untuk profil kanal/akun yang tidak bisa diputar.
 */
export function embedOf(platform: SocialPlatform, raw: string): Embed | null {
  const url = normalizeSocial(platform, raw);
  if (!url) return null;
  const u = new URL(url);
  const seg = u.pathname.split("/").filter(Boolean);
  if (platform === "spotify") {
    const at = seg.findIndex((s) => ["track", "album", "playlist", "artist", "episode", "show"].includes(s));
    const id = seg[at + 1];
    if (at < 0 || !id || !/^[A-Za-z0-9]{10,40}$/.test(id)) return null;
    const type = seg[at];
    return { src: `https://open.spotify.com/embed/${type}/${id}`, title: `Spotify ${type}`, height: type === "track" || type === "episode" ? 152 : 352 };
  }
  if (platform === "youtube") {
    let id: string | null = null;
    if (u.hostname === "youtu.be") id = seg[0] ?? null;
    else if (seg[0] === "watch") id = u.searchParams.get("v");
    else if (seg[0] === "shorts" || seg[0] === "embed" || seg[0] === "live") id = seg[1] ?? null;
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return { src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, title: "Video YouTube", height: 0, video: true };
  }
  if (platform === "soundcloud") {
    if (seg.length < 2 || u.hostname === "on.soundcloud.com") return null;
    return { src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://soundcloud.com/${seg.join("/")}`)}&color=%236b35ff&visual=false&show_comments=false`, title: "Pemutar SoundCloud", height: seg[1] === "sets" ? 300 : 166 };
  }
  if (platform === "applemusic") {
    if (!seg.some((s) => s === "album" || s === "playlist" || s === "song")) return null;
    return { src: `https://embed.music.apple.com/${seg.join("/")}${u.search}`, title: "Apple Music", height: seg.includes("song") ? 175 : 450 };
  }
  return null;
}

/** Pemutar dari URL apa saja (blok Pemutar): coba setiap platform yang punya pemutar resmi. */
export function embedFromUrl(raw: string): { platform: SocialPlatform; url: string; embed: Embed } | null {
  for (const p of ["spotify", "youtube", "soundcloud", "applemusic"] as SocialPlatform[]) {
    const url = normalizeSocial(p, raw);
    const embed = url ? embedOf(p, url) : null;
    if (url && embed) return { platform: p, url, embed };
  }
  return null;
}
