import type { GalaxyTheme } from "./types";

/** Nusantara Futura: kelopak kawung emas yang naik pelan di langit indigo-teal. */
export const theme: GalaxyTheme = {
  sky: ["#1b3f6b", "#c98a3a", "#2fb3a6"],
  background: "#06050f",
  fog: [170, 420],
  dust: { count: 8000, arms: 4, colors: ["#e8b04a", "#4fe6d2", "#ffe0a0", "#7a5cff"], twist: 0.07, thickness: 3 },
  core: { inner: "#ffe0a0", outer: "#2fb3a6", size: 32 },
  ambient: {
    count: 260,
    colors: ["#e8b04a", "#ffe0a0", "#4fe6d2"],
    size: 2.4,
    rise: 0.6,
    drift: 0.3,
    additive: true,
    paint(g, s) {
      // empat kelopak kawung mengelilingi satu titik
      g.translate(s / 2, s / 2);
      g.fillStyle = "rgba(255,255,255,0.95)";
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        g.beginPath();
        g.ellipse(0, -s * 0.2, s * 0.1, s * 0.19, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.beginPath();
      g.arc(0, 0, s * 0.05, 0, Math.PI * 2);
      g.fill();
    },
  },
  accent: "#4fe6d2",
};
