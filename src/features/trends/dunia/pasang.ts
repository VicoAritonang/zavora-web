import { flushSync } from "react-dom";
import type { TrendVibe } from "@/lib/core/types";
import { syncThemeColor } from "@/lib/theme/world-transition";
import type { Skin } from "../themes";
import { cssDunia } from "./palet";

/**
 * Memasang tema Trend ke dokumen: atribut html[data-trend] + satu <style>.
 * CSS-nya juga disimpan di perangkat, supaya skrip di layout.tsx bisa
 * memasangnya sebelum halaman digambar (tanpa kedip saat muat ulang).
 */

export const KUNCI_DUNIA = "zavora-dunia";
const ID = "dunia-css";

export interface TemaTerpasang {
  vibe: TrendVibe;
  skin: Skin;
}

function tulis(tema: TemaTerpasang | null, tampil: boolean) {
  const html = document.documentElement;
  let el = document.getElementById(ID);
  if (tema) {
    const css = cssDunia(tema.vibe, tema.skin);
    if (!el) {
      el = document.createElement("style");
      el.id = ID;
      document.head.append(el);
    }
    if (el.textContent !== css) el.textContent = css;
    try {
      localStorage.setItem(KUNCI_DUNIA, JSON.stringify({ v: 1, vibe: tema.vibe, css }));
    } catch {}
  } else {
    el?.remove();
    try {
      localStorage.removeItem(KUNCI_DUNIA);
    } catch {}
  }
  if (tema && tampil) html.dataset.trend = tema.vibe;
  else delete html.dataset.trend;
  syncThemeColor(html.dataset.theme === "dark" ? "dark" : "light");
}

// ── bentuk transisi: tiap Trend membuka dunianya dengan cara sendiri ──

const N = 24;
const langkah = (f: (t: number) => string) => Array.from({ length: N + 1 }, (_, i) => ({ clipPath: f(i / N), offset: i / N }));
const px = (v: number) => `${v.toFixed(1)}px`;
const poli = (p: [number, number][]) => `polygon(${p.map(([x, y]) => `${px(x)} ${px(y)}`).join(",")})`;
const lembut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - Math.pow(-2 * t + 2, 3) / 2);

function bingkai(vibe: TrendVibe, x: number, y: number, W: number, H: number) {
  const jauh = Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
  switch (vibe) {
    // bendera ditarik dari tengah layar ke atas dan bawah
    case "merdeka":
      return langkah((t) => `inset(${((1 - lembut(t)) * 50).toFixed(2)}% 0)`);
    // angin menyapu miring dari kiri, tepinya bergelombang seperti barisan daun
    case "gugur":
      return langkah((t) => {
        const maju = lembut(t) * (W + H * 0.5 + 160) - 80;
        const tepi: [number, number][] = Array.from({ length: 13 }, (_, i) => [maju - (H * 0.5 * i) / 12 + Math.sin(i * 1.7 + t * 9) * 26, (H * i) / 12]);
        return poli([[-200, 0], ...tepi, [-H, H]]);
      });
    // salju turun: tirai dari atas dengan tepi tidak rata
    case "salju":
      return langkah((t) => {
        const turun = lembut(t) * (H + 160) - 80;
        const tepi: [number, number][] = Array.from({ length: 17 }, (_, i) => [W - (W * i) / 16, turun + Math.sin(i * 2.3) * 34 + Math.sin(i * 0.9 + t * 6) * 22]);
        return poli([[0, -10], [W, -10], ...tepi]);
      });
    // letusan bintang dari titik klik
    case "kembang-api":
      return langkah((t) => {
        const r = lembut(t) * jauh * 2.1;
        return poli(Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2 + t * 0.7;
          const rr = i % 2 ? r * (0.5 + t * 0.5) : r;
          return [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
        }));
      });
    // kabut merayap: lingkaran yang tepinya bergolak
    case "seram":
      return langkah((t) => poli(Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * Math.PI * 2;
        const r = lembut(t) * jauh * 1.25 * (1 + 0.16 * Math.sin(a * 5 + t * 8) * (1 - t * 0.5));
        return [x + Math.cos(a) * r, y + Math.sin(a) * r];
      })));
    // tetes jatuh: lingkaran melebar seperti riak
    case "hujan":
      return langkah((t) => `circle(${px(lembut(t) * jauh * 1.04)} at ${px(x)} ${px(y)})`);
  }
}

let berjalan: ViewTransition | null = null;

/**
 * Ganti tema. `render` mengubah state React (pemandangan & efek) di dalam
 * transisi yang sama, jadi warna dan latar berganti serempak.
 */
export function pasangDunia(tema: TemaTerpasang | null, tampil: boolean, render: () => void, asal?: { x: number; y: number }, lama?: TrendVibe) {
  const tuntas = () => {
    tulis(tema, tampil);
    render();
  };
  if (!asal || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return tuntas();
  berjalan?.skipTransition();
  const html = document.documentElement;
  html.dataset.vt = "dunia";
  const vt = document.startViewTransition(() => flushSync(tuntas));
  berjalan = vt;
  const vibe = tema?.vibe ?? lama ?? "hujan";
  vt.ready
    .then(() => {
      html.animate(bingkai(vibe, asal.x, asal.y, window.innerWidth, window.innerHeight), { duration: 1250, easing: "linear", fill: "both", pseudoElement: "::view-transition-new(root)" });
    })
    .catch(() => {});
  vt.finished
    .catch(() => {})
    .finally(() => {
      if (berjalan !== vt) return;
      berjalan = null;
      delete html.dataset.vt;
    });
}

/** Hanya atribut: dipakai saat pindah ke/dari Studio Hours. */
export function tampilkanDunia(vibe: TrendVibe | null) {
  const html = document.documentElement;
  if (vibe) html.dataset.trend = vibe;
  else delete html.dataset.trend;
  syncThemeColor(html.dataset.theme === "dark" ? "dark" : "light");
}
