import type { GalaxyThemeId } from "@/lib/galaksi/types";
import type { GalaxyTheme } from "./types";

/**
 * Daftar tema. `THEME_PREVIEW` ringan (dipakai kartu 2D di /galaksi tanpa
 * Three.js); isi tema lengkap baru dimuat saat galaksinya dibuka.
 */
export const THEME_PREVIEW: Record<GalaxyThemeId, { bg: string; glow: string; accent: string }> = {
  "nusantara-futura": { bg: "radial-gradient(120% 90% at 30% 20%, #1b4c52 0%, #120d26 55%, #07050f 100%)", glow: "#e8b04a", accent: "#4fe6d2" },
  "kamar-hangat": { bg: "radial-gradient(120% 90% at 70% 30%, #6b3a22 0%, #2a1410 55%, #0d0606 100%)", glow: "#ffc27a", accent: "#ffd9a8" },
  "kilau-y2k": { bg: "radial-gradient(120% 90% at 40% 10%, #ff6ec7 0%, #3b1a6e 50%, #0a0a1e 100%)", glow: "#9ff0ff", accent: "#ff9cf0" },
  solarpunk: { bg: "radial-gradient(120% 90% at 60% 20%, #3f8a4a 0%, #0f2a22 55%, #050f0c 100%)", glow: "#f4ff9a", accent: "#9dff8a" },
  dreamcore: { bg: "radial-gradient(120% 90% at 50% 20%, #b8a8ff 0%, #4a4a8a 50%, #121230 100%)", glow: "#ffe0f5", accent: "#d8f6ff" },
  "buatan-tangan": { bg: "radial-gradient(120% 90% at 40% 30%, #8a5a3a 0%, #2e241c 55%, #110d0a 100%)", glow: "#f6ecd8", accent: "#ff8a6b" },
};

const LOADERS: Record<GalaxyThemeId, () => Promise<{ theme: GalaxyTheme }>> = {
  "nusantara-futura": () => import("./nusantara-futura"),
  "kamar-hangat": () => import("./kamar-hangat"),
  "kilau-y2k": () => import("./kilau-y2k"),
  solarpunk: () => import("./solarpunk"),
  dreamcore: () => import("./dreamcore"),
  "buatan-tangan": () => import("./buatan-tangan"),
};

/** Tema yang tidak dikenal (galaksi baru sebelum modulnya dirilis) memakai Kamar Hangat. */
export const loadTheme = (id: string) => (LOADERS[id as GalaxyThemeId] ?? LOADERS["kamar-hangat"])().then((m) => m.theme);
export const themePreview = (id: string) => THEME_PREVIEW[id as GalaxyThemeId] ?? THEME_PREVIEW["kamar-hangat"];
