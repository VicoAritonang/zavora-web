import type { GalaxyTheme } from "./types";

/** Kilau Y2K: kilatan bintang empat sudut warna krom dan permen. */
export const theme: GalaxyTheme = {
  sky: ["#3b1a6e", "#ff6ec7", "#4fe6ff"],
  background: "#0a0a1e",
  fog: [170, 420],
  dust: { count: 9000, arms: 3, colors: ["#ff9cf0", "#9ff0ff", "#fff0a8", "#c8d4ff"], twist: 0.1, thickness: 2.6 },
  core: { inner: "#ffffff", outer: "#ff6ec7", size: 30 },
  ambient: {
    count: 220,
    colors: ["#ffffff", "#ff9cf0", "#9ff0ff", "#fff0a8"],
    size: 2.8,
    rise: 0,
    drift: 0.5,
    additive: true,
    paint(g, s) {
      const c = s / 2;
      g.fillStyle = "rgba(255,255,255,1)";
      g.beginPath();
      // bintang empat sudut (sparkle) dengan sisi melengkung ke dalam
      g.moveTo(c, 0);
      g.quadraticCurveTo(c, c, s, c);
      g.quadraticCurveTo(c, c, c, s);
      g.quadraticCurveTo(c, c, 0, c);
      g.quadraticCurveTo(c, c, c, 0);
      g.fill();
    },
  },
  accent: "#ff9cf0",
};
