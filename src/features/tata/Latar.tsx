"use client";

import { memo, useMemo, type CSSProperties } from "react";
import { pathOf, star, ngon } from "@/components/poligon/geometry";
import { facetField } from "@/features/profil/art";
import { hashString, rng } from "@/lib/utils";
import type { Tema } from "./types";

/**
 * Latar halaman profil: pola gratis (CSS/SVG) dan latar toko yang bergerak.
 * Dipasang fixed di belakang konten (z negatif), jadi seluruh halaman ikut
 * berganti suasana. Semua warna berasal dari hex yang sudah divalidasi.
 */

const svgUrl = (svg: string) => `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
const alpha = (hex: string, a: number) => `${hex}${Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, "0")}`;

function polaCss(t: Tema): CSSProperties {
  const { pola, warna: c, kuat } = t.latar;
  const bg = t.warna.bg;
  switch (pola) {
    case "titik":
      return { backgroundColor: bg, backgroundImage: `radial-gradient(${alpha(c, 0.35 + kuat * 0.6)} 1.3px, transparent 1.6px)`, backgroundSize: "22px 22px" };
    case "kisi":
      return { backgroundColor: bg, backgroundImage: `linear-gradient(${alpha(c, kuat * 0.5)} 1px, transparent 1px), linear-gradient(90deg, ${alpha(c, kuat * 0.5)} 1px, transparent 1px)`, backgroundSize: "36px 36px" };
    case "garis":
      return { backgroundColor: bg, backgroundImage: `repeating-linear-gradient(135deg, ${alpha(c, kuat * 0.55)} 0 1px, transparent 1px 14px)` };
    case "gelombang":
      return { backgroundColor: bg, backgroundImage: svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='40'><path d='M0 20 Q30 0 60 20 T120 20' fill='none' stroke='${c}' stroke-opacity='${(0.2 + kuat * 0.6).toFixed(2)}' stroke-width='2'/></svg>`), backgroundSize: "120px 40px" };
    case "kawung":
    case "mega":
      return {
        backgroundColor: bg,
        backgroundImage: svgUrl(
          pola === "kawung"
            ? `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60'><g fill='${c}' fill-opacity='${(0.15 + kuat * 0.5).toFixed(2)}'><ellipse cx='30' cy='13' rx='8' ry='13'/><ellipse cx='30' cy='47' rx='8' ry='13'/><ellipse cx='13' cy='30' rx='13' ry='8'/><ellipse cx='47' cy='30' rx='13' ry='8'/></g><circle cx='30' cy='30' r='3' fill='${c}' fill-opacity='0.6'/></svg>`
            : `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='120'><g fill='none' stroke='${c}' stroke-opacity='${(0.25 + kuat * 0.55).toFixed(2)}' stroke-width='3'><path d='M20 90 q0-40 40-40 q10-30 40-20 q30-20 50 10 q40 0 40 40'/><path d='M40 90 q0-26 26-26 q8-20 30-12 q22-14 36 8 q28 0 28 30'/><path d='M60 90 q0-12 14-12 q6-10 18-6 q12-6 18 6 q14 0 14 12'/></g></svg>`,
        ),
        backgroundSize: pola === "kawung" ? "60px 60px" : "240px 120px",
      };
    case "gradasi":
      return { background: `radial-gradient(120% 80% at 80% 0%, ${alpha(c, 0.35 + kuat * 0.55)}, transparent 60%), radial-gradient(90% 70% at 0% 100%, ${alpha(t.warna.accent, 0.12 + kuat * 0.3)}, transparent 60%), ${bg}` };
    case "hujan":
      return { backgroundColor: bg, backgroundImage: `repeating-linear-gradient(105deg, transparent 0 22px, ${alpha(c, 0.2 + kuat * 0.4)} 22px 23px, transparent 23px 40px)`, backgroundSize: "40px 160px" };
    default:
      return { backgroundColor: bg };
  }
}

const Faset = memo(function Faset({ seed, color, kuat }: { seed: number; color: string; kuat: number }) {
  const facets = useMemo(() => facetField(seed, 1600, 1000, 12, 8), [seed]);
  return (
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      {facets.map((f, i) => (
        <path key={i} d={pathOf(f.pts)} fill={color} fillOpacity={(f.shade * 0.22 * (0.3 + kuat)).toFixed(3)} />
      ))}
    </svg>
  );
});

function Bintang({ seed, color }: { seed: number; color: string }) {
  const r = rng(seed);
  const dots = Array.from({ length: 90 }, () => [r() * 100, r() * 100, 0.6 + r() * 1.6, r()]);
  return (
    <>
      <div className="absolute inset-0" style={{ background: `radial-gradient(80% 60% at 50% 0%, ${alpha(color, 0.55)}, transparent 70%)` }} />
      {dots.map(([x, y, s, o], i) => (
        <span key={i} className={i % 7 === 0 ? "rumah-twinkle absolute rounded-full bg-white" : "absolute rounded-full bg-white"} style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, opacity: 0.3 + o * 0.7, animationDelay: `${(i % 9) * 0.3}s` }} />
      ))}
      {[0, 1, 2].map((i) => <span key={i} className="latar-meteor" style={{ left: `${55 + i * 15}%`, top: `${8 + i * 14}%`, animationDelay: `${i * 2.3}s` }} />)}
    </>
  );
}

function Ambien({ jenis, accent, seed }: { jenis: Tema["ambien"]; accent: string; seed: number }) {
  const items = useMemo(() => {
    const r = rng(seed + 11);
    return Array.from({ length: jenis === "poligon" ? 9 : 22 }, (_, i) => ({ x: r() * 100, y: r() * 100, s: r(), d: 6 + r() * 10, delay: -r() * 10, k: i }));
  }, [jenis, seed]);
  if (jenis === "tanpa") return null;
  return (
    <div aria-hidden className="tata-latar pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {items.map((it) =>
        jenis === "poligon" ? (
          <svg key={it.k} viewBox="-30 -30 60 60" className="ambien-poligon" style={{ left: `${it.x}%`, top: `${it.y}%`, width: 30 + it.s * 50, animationDuration: `${it.d}s`, animationDelay: `${it.delay}s`, opacity: 0.18 }}>
            <path d={pathOf(it.k % 3 === 0 ? star(5, 0, 0, 26, 11) : ngon(3 + (it.k % 4), 0, 0, 26))} fill={accent} />
          </svg>
        ) : jenis === "kunang" ? (
          <span key={it.k} className="ambien-kunang" style={{ left: `${it.x}%`, top: `${it.y}%`, width: 4 + it.s * 4, height: 4 + it.s * 4, background: accent, boxShadow: `0 0 12px ${accent}`, animationDuration: `${it.d / 2}s`, animationDelay: `${it.delay}s` }} />
        ) : (
          <span key={it.k} className="ambien-butir" style={{ left: `${it.x}%`, top: 0, width: 3 + it.s * 4, height: 3 + it.s * 4, background: alpha(accent, 0.55), animationDuration: `${it.d + 6}s`, animationDelay: `${it.delay * 2}s` }} />
        ),
      )}
    </div>
  );
}

export const Latar = memo(function Latar({ tema, handle }: { tema: Tema; handle: string }) {
  const seed = hashString(handle);
  const { pola, warna, kuat } = tema.latar;
  return (
    <>
      <div aria-hidden className={`tata-latar pointer-events-none fixed inset-0 -z-10 overflow-hidden ${pola === "hujan" ? "latar-hujan" : pola === "mega" ? "latar-mega" : ""}`} style={polaCss(tema)}>
        {pola === "faset" && <Faset seed={seed} color={warna} kuat={kuat} />}
        {pola === "bintang" && <Bintang seed={seed} color={warna} />}
        {pola === "aurora" && (
          <div className="latar-aurora absolute inset-0">
            <span style={{ left: "-10%", top: "-20%", width: "60vw", height: "50vh", background: alpha(warna, 0.55) }} />
            <span style={{ right: "-15%", top: "10%", width: "55vw", height: "45vh", background: alpha(tema.warna.accent, 0.45), animationDelay: "-6s" }} />
            <span style={{ left: "20%", bottom: "-25%", width: "50vw", height: "40vh", background: alpha(warna, 0.35), animationDelay: "-12s" }} />
          </div>
        )}
      </div>
      <Ambien jenis={tema.ambien} accent={tema.warna.accent} seed={seed} />
    </>
  );
});
