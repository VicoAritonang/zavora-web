import { softDot, type GalaxyTheme } from "./types";

/** Kamar Hangat: debu lampu kuning yang melayang naik seperti uap teh. */
export const theme: GalaxyTheme = {
  sky: ["#5a2a1a", "#ff9f6b", "#3a1a3a"],
  background: "#0d0606",
  fog: [160, 400],
  dust: { count: 7000, arms: 2, colors: ["#ffc27a", "#ff9f6b", "#ffe6c8", "#b8734a"], twist: 0.09, thickness: 3.6 },
  core: { inner: "#ffe6c8", outer: "#ff9f6b", size: 36 },
  ambient: { count: 320, colors: ["#ffd49a", "#ffc27a", "#fff0dc"], size: 1.8, rise: 0.45, drift: 0.15, additive: true, paint: softDot },
  accent: "#ffd9a8",
};
