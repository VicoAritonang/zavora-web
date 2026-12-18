import type { GalaxyTheme } from "./types";

/** Dreamcore: gumpalan awan pastel yang lewat sangat pelan. */
export const theme: GalaxyTheme = {
  sky: ["#4a4a8a", "#ffc6e6", "#a8dcff"],
  background: "#121230",
  fog: [140, 360],
  dust: { count: 6500, arms: 2, colors: ["#e3d1ff", "#ffe0f5", "#d8f6ff", "#b8c6ff"], twist: 0.05, thickness: 5 },
  core: { inner: "#fff4fb", outer: "#c7b6ff", size: 44 },
  ambient: {
    count: 90,
    colors: ["#ffffff", "#ffe0f5", "#d8f6ff"],
    size: 9,
    rise: 0.05,
    drift: 0.12,
    additive: false,
    paint(g, s) {
      g.fillStyle = "rgba(255,255,255,0.22)";
      for (const [x, y, r] of [[0.32, 0.56, 0.2], [0.5, 0.46, 0.26], [0.7, 0.56, 0.19], [0.5, 0.62, 0.2]] as const) {
        g.beginPath();
        g.arc(x * s, y * s, r * s, 0, Math.PI * 2);
        g.fill();
      }
    },
  },
  accent: "#ffe0f5",
};
