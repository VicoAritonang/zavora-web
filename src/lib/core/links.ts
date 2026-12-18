/**
 * Halaman tautan (link-in-bio). Satu akun boleh punya beberapa halaman,
 * masing-masing akar URL sendiri untuk ditaruh di bio platform lain:
 *
 *   zavora.id/@raka          profil utama; halaman utama tampil di atasnya
 *   zavora.id/@raka/komisi   halaman tautan mandiri (ringan, tanpa app shell)
 *
 * Modul ini dipakai klien dan server, tanpa dependensi (validasi Zod ada di
 * links-schema.ts supaya halaman publik tidak ikut memuat Zod).
 */

export type LinkKind = "link" | "karya" | "header";

export interface LinkItem {
  id: string;
  kind: LinkKind;
  label: string;
  /** kind "link" */
  url?: string;
  /** kind "karya": karya milik pemilik halaman */
  karyaId?: string;
  enabled: boolean;
  /** hanya untuk pemilik (editor) */
  clicks?: number;
}

export const LINK_PRESETS = {
  kertas: { label: "Kertas", bg: "#fbfaf7", fg: "#1b1726", muted: "#6b6578", btn: "#ffffff", btnFg: "#1b1726", line: "#e6e1d8", dark: false },
  malam: { label: "Malam", bg: "#0d0a18", fg: "#f3efff", muted: "#a49cba", btn: "#1b1630", btnFg: "#f3efff", line: "#2c2545", dark: true },
  senja: { label: "Senja", bg: "linear-gradient(170deg,#2a1240 0%,#7b2d52 48%,#e58a4e 100%)", fg: "#fff4e8", muted: "#f6cfb4", btn: "rgba(255,244,232,0.14)", btnFg: "#fff4e8", line: "rgba(255,244,232,0.28)", dark: true },
  lumut: { label: "Lumut", bg: "linear-gradient(180deg,#e9f3e4 0%,#cfe5cf 100%)", fg: "#14321f", muted: "#4d6b55", btn: "#f7fbf4", btnFg: "#14321f", line: "#a9cdb0", dark: false },
  neon: { label: "Neon", bg: "radial-gradient(120% 80% at 50% 0%,#2b0b3f 0%,#090814 60%)", fg: "#fdf0ff", muted: "#c39bd6", btn: "rgba(255,79,184,0.12)", btnFg: "#ffe6f6", line: "#ff4fb8", dark: true },
  kawung: { label: "Kawung", bg: "#f4ead8", fg: "#3a2414", muted: "#7c5e44", btn: "#fffaf0", btnFg: "#3a2414", line: "#c9a77c", dark: false },
} as const;
export type LinkPreset = keyof typeof LINK_PRESETS;

export const LINK_BUTTONS = { pil: "Pil", kotak: "Kotak", garis: "Garis" } as const;
export type LinkButton = keyof typeof LINK_BUTTONS;

export interface LinkTheme {
  preset: LinkPreset;
  button: LinkButton;
}

export interface LinkPage {
  slug: string;
  title: string;
  bio: string;
  theme: LinkTheme;
  /** tampilkan ikon Spotify/YouTube/Instagram/TikTok dari profil */
  showSocial: boolean;
  /** halaman utama: tampil di profil @handle */
  primary: boolean;
  items: LinkItem[];
  /** hanya untuk pemilik (editor) */
  views?: number;
}

export const LINK_LIMITS = { pages: 5, items: 30, label: 80, title: 60, bio: 160, url: 500 } as const;

export const DEFAULT_THEME: LinkTheme = { preset: "kertas", button: "pil" };

const SLUG = /^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$/;
export const isPageSlug = (s: string) => SLUG.test(s) && !s.includes("--");

/**
 * URL tautan yang aman dijadikan href: hanya http(s), tanpa kredensial,
 * diberi skema https bila ditulis tanpa skema ("instagram.com/raka").
 * null untuk javascript:, data:, mailto:, dan bentuk lain.
 */
export function safeLinkUrl(raw: string | undefined | null): string | null {
  const input = (raw ?? "").trim();
  if (!input || input.length > LINK_LIMITS.url) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(input);
  if (hasScheme && !/^https?:\/\//i.test(input)) return null;
  let url: URL;
  try {
    url = new URL(hasScheme ? input : `https://${input}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  if (!url.hostname.includes(".") || url.hostname.endsWith(".")) return null;
  return url.toString();
}

/** Domain singkat untuk label kecil di bawah tombol ("instagram.com"). */
export function linkHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export const pageHref = (handle: string, page: Pick<LinkPage, "slug" | "primary">, opts?: { standalone?: boolean }) =>
  page.primary && !opts?.standalone ? `/@${handle}` : `/@${handle}/${page.slug}`;

/** id item baru di klien: `l_` + 12 karakter base32 (sama dengan bentuk di database). */
export function newLinkId() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `l_${Array.from(bytes, (b) => alphabet[b & 31]).join("")}`;
}
export const isLinkId = (s: unknown): s is string => typeof s === "string" && /^l_[a-z2-7]{12}$/.test(s);

/**
 * Simpan satu halaman ke daftar, dengan aturan halaman utama yang sama
 * dengan server (lib/db/links.ts): halaman pertama selalu utama, dan
 * halaman utama hanya berganti bila halaman lain ditunjuk menjadi utama.
 */
export function applyPage(pages: LinkPage[], page: LinkPage, prevSlug?: string): LinkPage[] {
  const key = prevSlug ?? page.slug;
  const at = pages.findIndex((p) => p.slug === key);
  const old = at >= 0 ? pages[at] : undefined;
  const primary = page.primary || pages.length === 0 || !!old?.primary;
  const list = pages.filter((p) => p.slug !== key).map((p) => (primary ? { ...p, primary: false } : p));
  list.splice(at >= 0 ? at : list.length, 0, { ...page, primary });
  return list.sort((a, b) => Number(b.primary) - Number(a.primary));
}

/** Hapus halaman; bila itu halaman utama, halaman berikutnya naik menjadi utama. */
export function removePage(pages: LinkPage[], slug: string): LinkPage[] {
  const rest = pages.filter((p) => p.slug !== slug);
  if (rest.length && !rest.some((p) => p.primary)) rest[0] = { ...rest[0], primary: true };
  return rest;
}
