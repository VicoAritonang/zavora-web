import type { GalaxyTheme } from "./types";

/** Solarpunk: daun kecil dan serbuk sari yang hanyut di cahaya matahari. */
export const theme: GalaxyTheme = {
  sky: ["#0f3a2a", "#f4d35e", "#3fa7c8"],
  background: "#050f0c",
  fog: [170, 420],
  dust: { count: 8000, arms: 3, colors: ["#9dff8a", "#f4ff9a", "#6ad6ff", "#4f9a52"], twist: 0.08, thickness: 3.2 },
  core: { inner: "#fff6b0", outer: "#7bd66a", size: 34 },
  ambient: {
    count: 240,
    colors: ["#9dff8a", "#c8ff8d", "#f4ff9a"],
    size: 2.6,
    rise: -0.25,
    drift: 0.6,
    additive: false,
    paint(g, s) {
      g.translate(s / 2, s / 2);
      g.rotate(-0.6);
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.beginPath();
      g.moveTo(0, -s * 0.42);
      g.quadraticCurveTo(s * 0.32, 0, 0, s * 0.42);
      g.quadraticCurveTo(-s * 0.32, 0, 0, -s * 0.42);
      g.fill();
      g.strokeStyle = "rgba(0,0,0,0.25)";
      g.lineWidth = s * 0.03;
      g.beginPath();
      g.moveTo(0, -s * 0.38);
      g.lineTo(0, s * 0.38);
      g.stroke();
    },
  },
  accent: "#c8ff8d",
};
