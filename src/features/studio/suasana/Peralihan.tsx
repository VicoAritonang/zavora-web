"use client";

import { useEffect, useRef, useState } from "react";
import { ease, lerpPoly, pathOf, resample, type Pt } from "@/components/poligon/geometry";
import { prefersReducedMotion } from "@/lib/utils";
import { SUASANA, type SuasanaId } from "./tema";

/**
 * Peralihan antar tempat: lambang tempat lama (mis. buku) berubah wujud
 * menjadi poligon raksasa berwarna tempat baru yang menutup layar, lalu
 * menyusut menjadi lambang tempat baru (mis. cangkir) sebelum menghilang.
 * Semua bentuk di-resample ke jumlah titik yang sama (geometry.ts), jadi
 * apa pun bisa menjadi apa pun tanpa pustaka morphing.
 */

const DUR = 1100;

/** Skalakan lambang 100×100 ke tengah layar. */
function place(poly: Pt[], w: number, h: number, size: number): Pt[] {
  const k = size / 100;
  return poly.map(([x, y]) => [w / 2 + (x - 50) * k, h / 2 + (y - 50) * k] as const);
}

/** Lingkaran besar yang menutup seluruh layar (dengan sedikit gerigi agar terasa "poligon"). */
function cover(w: number, h: number): Pt[] {
  const r = Math.hypot(w, h) * 0.62;
  return Array.from({ length: 24 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 24) * Math.PI * 2;
    const rr = r * (i % 2 ? 0.94 : 1);
    return [w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr] as const;
  });
}

export function Peralihan({ id }: { id: SuasanaId }) {
  const prev = useRef<SuasanaId>(id);
  const [run, setRun] = useState<{ from: SuasanaId; to: SuasanaId; key: number } | null>(null);
  const path = useRef<SVGPathElement>(null);
  const mark = useRef<SVGPathElement>(null);
  const root = useRef<SVGSVGElement>(null);

  // Mulai peralihan saat suasana berubah (bukan saat pertama kali dimuat).
  useEffect(() => {
    if (prev.current === id) return;
    const from = prev.current;
    prev.current = id;
    if (prefersReducedMotion()) return;
    const t = window.setTimeout(() => setRun({ from, to: id, key: Date.now() }), 0);
    return () => window.clearTimeout(t);
  }, [id]);

  useEffect(() => {
    if (!run) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const size = Math.min(w, h) * 0.22;
    const a = resample(place(SUASANA[run.from].lambang(), w, h, size));
    const big = resample(cover(w, h));
    const b = resample(place(SUASANA[run.to].lambang(), w, h, size));
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / DUR);
      const el = path.current;
      const m = mark.current;
      const svg = root.current;
      if (!el || !m || !svg) return;
      if (t < 0.45) {
        // lambang lama membesar menjadi tirai warna tempat baru
        const k = ease.inOut(t / 0.45);
        el.setAttribute("d", pathOf(lerpPoly(a, big, k)));
        m.setAttribute("d", pathOf(lerpPoly(a, big, Math.min(1, k * 1.25))));
        m.style.opacity = String(1 - k);
        svg.style.opacity = "1";
      } else {
        // tirai menyusut menjadi lambang tempat baru, lalu memudar
        const k = ease.out((t - 0.45) / 0.55);
        el.setAttribute("d", pathOf(big));
        el.style.opacity = String(1 - k);
        m.setAttribute("d", pathOf(lerpPoly(big, b, Math.min(1, k * 1.2))));
        m.style.opacity = String(k < 0.7 ? Math.min(1, k * 2) : (1 - k) / 0.3);
      }
      if (t < 1) raf = requestAnimationFrame(frame);
      else setRun(null);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  if (!run) return null;
  const to = SUASANA[run.to];
  const from = SUASANA[run.from];
  return (
    <svg key={run.key} ref={root} aria-hidden className="pointer-events-none fixed inset-0 z-[70] h-full w-full" style={{ opacity: 0 }}>
      <defs>
        <radialGradient id="sh-tirai" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stopColor={to.bg[1]} />
          <stop offset="100%" stopColor={to.bg[0]} />
        </radialGradient>
      </defs>
      <path ref={path} fill="url(#sh-tirai)" />
      <path ref={mark} fill="none" stroke={to.accent} strokeWidth="2.5" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 12px ${to.accent}88)` }} data-dari={from.id} />
    </svg>
  );
}
