import type { TrendVibe } from "@/lib/core/types";
import { campur, hexKeLch, lchKeHex, sampaiKontras } from "@/lib/theme/warna";
import type { Skin } from "../themes";

/**
 * Palet "Dunia Trend": satu nuansa Trend diturunkan menjadi token lengkap
 * untuk mode terang dan malam. Nuansa aslinya gelap semua, jadi versi terang
 * dihitung dari rona yang sama: kertas tipis berwarna, aksen yang digelapkan
 * sampai terbaca. Kontrasnya dijaga tes (dunia.test.ts).
 */

export interface PaletDunia {
  bg: string;
  surface: string;
  sunken: string;
  tint: string;
  line: string;
  lineStrong: string;
  ink: string;
  muted: string;
  faint: string;
  accent: string;
  accentHover: string;
  accentFg: string;
  accentSoftFg: string;
  /** langit pemandangan: atas, tengah, bawah */
  langit: [string, string, string];
  /** siluet dari yang terjauh sampai terdekat */
  siluet: [string, string, string];
  /** cahaya: bulan, matahari, jendela */
  cahaya: string;
  /** warna partikel yang terlihat di latar ini */
  fx: string[];
}

export type ModeDunia = "light" | "dark";

function malam(skin: Skin): PaletDunia {
  const [a, b] = skin.bg;
  const h = hexKeLch(b).h;
  const ink = lchKeHex({ l: 0.975, c: 0.012, h });
  const surface = campur(a, b, 0.42);
  const tint = campur(a, b, 0.92);
  return {
    bg: a,
    surface,
    sunken: campur(a, b, 0.2),
    tint,
    line: campur(b, skin.accent, 0.1),
    lineStrong: campur(b, skin.accent, 0.26),
    ink,
    muted: sampaiKontras({ l: 0.74, c: 0.028, h }, tint, 4.6, 1),
    faint: sampaiKontras({ l: 0.6, c: 0.03, h }, surface, 3.2, 1),
    accent: skin.accent,
    accentHover: campur(skin.accent, "#ffffff", 0.28),
    accentFg: campur(a, "#000000", 0.25),
    accentSoftFg: campur(skin.accent, "#ffffff", 0.16),
    langit: [a, campur(a, b, 0.55), campur(b, skin.accent, 0.12)],
    siluet: [campur(a, b, 0.78), campur(a, b, 0.5), campur(a, "#000000", 0.35)],
    cahaya: skin.accent,
    fx: skin.fx,
  };
}

function siang(vibe: TrendVibe, skin: Skin): PaletDunia {
  const aks = hexKeLch(skin.accent);
  // kuning yang digelapkan jatuh ke hijau zaitun; digeser ke oranye supaya tetap terasa hangat
  const h = aks.h > 68 && aks.h < 112 ? 62 : aks.h;
  const latar = vibe === "merdeka" ? 40 : h;
  const k = (l: number, c: number, r = latar) => lchKeHex({ l, c, h: r });
  const accent = sampaiKontras({ l: 0.58, c: Math.max(0.125, aks.c), h }, "#ffffff", 4.7, -1);
  const tint = k(0.925, 0.042, h);
  const siluet: [string, string, string] = [k(0.915, 0.03), k(0.88, 0.04), k(0.835, 0.052)];
  return {
    bg: k(0.966, 0.014),
    surface: k(0.993, 0.005),
    sunken: k(0.945, 0.018),
    tint,
    line: k(0.893, 0.024),
    lineStrong: k(0.82, 0.036),
    ink: k(0.23, 0.035),
    muted: sampaiKontras({ l: 0.5, c: 0.035, h: latar }, siluet[1], 4.6, -1),
    faint: k(0.62, 0.032),
    accent,
    accentHover: campur(accent, "#000000", 0.14),
    accentFg: "#ffffff",
    accentSoftFg: sampaiKontras({ l: 0.46, c: Math.max(0.12, aks.c), h }, tint, 5, -1),
    langit: [k(0.93, 0.036), k(0.962, 0.018), k(0.945, 0.03)],
    siluet,
    cahaya: k(0.9, 0.09, h),
    // partikel terang tidak terlihat di atas kertas: digelapkan, jenuhnya dijaga
    fx: skin.fx.map((c) => {
      const x = hexKeLch(c);
      return x.c < 0.02 ? k(0.78, 0.06, h) : lchKeHex({ l: Math.min(0.7, x.l), c: Math.max(0.11, x.c), h: x.h });
    }),
  };
}

export const paletDunia = (vibe: TrendVibe, skin: Skin, mode: ModeDunia): PaletDunia => (mode === "dark" ? malam(skin) : siang(vibe, skin));

const pct = (hex: string, n: number) => `color-mix(in srgb, ${hex} ${n}%, transparent)`;

/** Semua token situs + token dunia (--dn-*) untuk satu mode. */
function token(p: PaletDunia, mode: ModeDunia, gelap: PaletDunia): string {
  const g = mode === "dark";
  const t: Record<string, string> = {
    "--bg": p.bg,
    "--surface": p.surface,
    "--surface-sunken": p.sunken,
    "--surface-tint": p.tint,
    "--border": p.line,
    "--border-strong": p.lineStrong,
    "--text": p.ink,
    "--text-muted": p.muted,
    "--text-faint": p.faint,
    "--accent": p.accent,
    "--accent-hover": p.accentHover,
    "--accent-fg": p.accentFg,
    "--accent-soft": p.tint,
    "--accent-soft-fg": p.accentSoftFg,
    "--focus-ring": pct(p.accent, 50),
    "--glass": pct(g ? p.surface : p.bg, 74),
    "--orb-a": pct(p.accent, g ? 34 : 42),
    "--orb-b": pct(p.cahaya, g ? 24 : 60),
    "--shadow-glow": `0 8px 24px ${pct(p.accent, 34)}`,
    "--accent-cast": g ? "none" : `-6px 10px 20px -10px ${pct(p.accent, 60)}`,
    "--accent-halo": g ? `0 0 0 1px ${pct(p.accent, 35)}, 0 0 34px 2px ${pct(p.accent, 34)}` : `-8px 14px 26px -10px ${pct(p.accent, 65)}`,
    "--card-shadow": g ? "none" : `-10px 18px 40px -22px ${pct(p.accentSoftFg, 26)}, -2px 3px 8px -4px ${pct(p.accentSoftFg, 9)}`,
    "--card-shadow-hover": g ? `0 18px 50px -24px ${pct(p.accent, 40)}` : `-18px 30px 56px -24px ${pct(p.accentSoftFg, 36)}`,
    "--card-sheen": `linear-gradient(180deg, ${pct(p.accent, g ? 7 : 4)}, transparent 42%)`,
    "--lamp-line": p.lineStrong,
    "--pg-a": p.accent,
    "--pg-soft": p.tint,
    "--pg-line": p.line,
    "--pg-bg": p.sunken,
    "--pg-ink": p.ink,
    "--pg-muted": p.muted,
    // warna brand yang dipakai langsung (bg-night, bg-lavender): panel gelap ikut bernuansa Trend
    "--zv-lavender": gelap.accent,
    "--zv-night": gelap.bg,
    "--zv-deep": gelap.surface,
    "--dn-bg": p.bg,
    "--dn-surface": p.surface,
    "--dn-sunken": p.sunken,
    "--dn-tint": p.tint,
    "--dn-line": p.line,
    "--dn-line-strong": p.lineStrong,
    "--dn-ink": p.ink,
    "--dn-muted": p.muted,
    "--dn-faint": p.faint,
    "--dn-accent": p.accent,
    "--dn-accent-hover": p.accentHover,
    "--dn-accent-fg": p.accentFg,
    "--dn-accent-soft-fg": p.accentSoftFg,
    "--dn-langit-1": p.langit[0],
    "--dn-langit-2": p.langit[1],
    "--dn-langit-3": p.langit[2],
    "--dn-jauh": p.siluet[0],
    "--dn-tengah": p.siluet[1],
    "--dn-dekat": p.siluet[2],
    "--dn-cahaya": p.cahaya,
    "--dn-fx-1": p.fx[0],
    "--dn-fx-2": p.fx[1],
    "--dn-fx-3": p.fx[2] ?? p.fx[0],
  };
  return Object.entries(t)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
}

/** CSS siap pasang. Selektornya lebih khusus dari globals.css, jadi menang apa pun urutannya. */
export function cssDunia(vibe: TrendVibe, skin: Skin): string {
  const gelap = paletDunia(vibe, skin, "dark");
  const terang = paletDunia(vibe, skin, "light");
  return `html[data-trend][data-theme="light"],html[data-trend] [data-theme="light"]{${token(terang, "light", gelap)}}html[data-trend][data-theme="dark"],html[data-trend] [data-theme="dark"]{${token(gelap, "dark", gelap)}}`;
}
