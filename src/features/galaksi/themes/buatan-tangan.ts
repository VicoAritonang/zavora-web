import type { GalaxyTheme } from "./types";

/** Buatan Tangan: bercak tinta dan serat kertas, tidak ada yang bulat sempurna. */
export const theme: GalaxyTheme = {
  sky: ["#3a2a1e", "#b8643a", "#5a6a7a"],
  background: "#110d0a",
  fog: [160, 400],
  dust: { count: 7000, arms: 3, colors: ["#f6ecd8", "#e89a6b", "#c9a77c", "#8f8270"], twist: 0.075, thickness: 3.4 },
  core: { inner: "#fff6e6", outer: "#e89a6b", size: 30 },
  ambient: {
    count: 260,
    colors: ["#f6ecd8", "#efe4d2", "#ff8a6b"],
    size: 2.2,
    rise: 0.12,
    drift: 0.2,
    additive: false,
    paint(g, s) {
      // bercak tinta: lingkaran tidak rata dari beberapa titik acak
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.beginPath();
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = s * (0.3 + 0.1 * Math.sin(i * 2.3) + 0.06 * Math.cos(i * 5.1));
        const x = s / 2 + Math.cos(a) * r;
        const y = s / 2 + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.fill();
    },
  },
  accent: "#ff8a6b",
};
