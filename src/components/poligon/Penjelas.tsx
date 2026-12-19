"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { centroid, clamp01, ease, lerpPoly, pathOf, resample, scaleAround, type Poly, type Pt } from "./geometry";

/**
 * Penjelas Poligon: animasi penjelas yang ditulis sebagai kode, bukan video
 * (gaya Claude Motion). Satu naskah = beberapa adegan; tiap adegan hanya
 * daftar bentuk ber-id + satu kalimat. Bentuk dengan id yang sama di dua
 * adegan berubah wujud, yang baru tumbuh dari pusatnya, yang hilang
 * menyusut. Semua bentuk datar, tanpa garis tepi dan tanpa gradien, dengan
 * palet --pg-* (lihat globals.css) yang ikut terang/gelap.
 *
 * Satu loop rAF menulis atribut `d` langsung ke DOM (tanpa render ulang
 * React), berhenti saat di luar layar atau tab tersembunyi, dan tidak
 * berputar sendiri untuk pengguna yang memilih reduced motion.
 */

export type Tone = "a" | "b" | "c" | "d" | "e" | "ink" | "soft" | "line" | "bg" | "muted";

export interface Shape {
  id: string;
  poly: Poly;
  tone?: Tone;
  opacity?: number;
  /** amplitudo melayang (px viewBox); 0 = diam */
  float?: number;
  /** lapisan; bawaan 0. Selain itu urutan muncul pertama yang menentukan siapa di atas. */
  z?: number;
}

export interface Label {
  id: string;
  x: number;
  y: number;
  text: string;
  tone?: Tone;
  size?: number;
  anchor?: "start" | "middle" | "end";
  weight?: number;
}

export interface Scene {
  caption: string;
  /** detik diam setelah transisi; bawaan dihitung dari panjang kalimat */
  hold?: number;
  shapes: Shape[];
  labels?: Label[];
}

export interface Script {
  id: string;
  title: string;
  w?: number;
  h?: number;
  scenes: Scene[];
}

const MORPH = 0.9;
const STAGGER = 0.04;
const MAX_STAGGER = 0.45;

interface Frame {
  pts: Pt[];
  c: Pt;
  tone: Tone;
  opacity: number;
  float: number;
}

interface Compiled {
  ids: string[];
  scenes: Map<string, Frame>[];
  holds: number[];
}

export const holdFor = (s: Scene) => s.hold ?? Math.min(6.5, 2.4 + s.caption.length * 0.032);

function compile(script: Script): Compiled {
  const ids: string[] = [];
  const z = new Map<string, number>();
  const scenes = script.scenes.map((sc) => {
    const m = new Map<string, Frame>();
    for (const s of sc.shapes) {
      if (!ids.includes(s.id)) ids.push(s.id);
      z.set(s.id, Math.min(z.get(s.id) ?? Infinity, s.z ?? 0));
      const pts = resample(s.poly);
      m.set(s.id, { pts, c: centroid(pts), tone: s.tone ?? "a", opacity: s.opacity ?? 1, float: s.float ?? 0 });
    }
    return m;
  });
  const order = new Map(ids.map((id, i) => [id, i]));
  ids.sort((a, b) => z.get(a)! - z.get(b)! || order.get(a)! - order.get(b)!);
  return { ids, scenes, holds: script.scenes.map(holdFor) };
}

export const toneVar = (t: Tone) => `var(--pg-${t})`;

function useReducedMotionPref() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function Penjelas({
  script,
  className,
  stageClassName,
  autoPlay = true,
  compact = false,
  eyebrow = "Cara kerja",
}: {
  script: Script;
  className?: string;
  stageClassName?: string;
  autoPlay?: boolean;
  compact?: boolean;
  eyebrow?: string | null;
}) {
  const W = script.w ?? 320;
  const H = script.h ?? 200;
  const compiled = useMemo(() => compile(script), [script]);
  const reduced = useReducedMotionPref();
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [ended, setEnded] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const segRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const st = useRef({ scene: 0, prev: -1, elapsed: 0, last: 0, raf: 0, visible: false, clock: 0, kick: () => {} });

  const active = playing && !reduced;

  const draw = useCallback(() => {
    const s = st.current;
    const cur = compiled.scenes[s.scene];
    const prev = s.prev >= 0 ? compiled.scenes[s.prev] : null;
    const instant = reduced;
    compiled.ids.forEach((id, i) => {
      const el = pathRefs.current[i];
      if (!el) return;
      const to = cur.get(id);
      const from = prev?.get(id);
      const order = Math.min(MAX_STAGGER, i * STAGGER);
      const q = instant ? 1 : clamp01((s.elapsed - order) / MORPH);
      const k = ease.inOut(q);
      let pts: Pt[] | null = null;
      let op = 0;
      let tone: Tone = "a";
      let fl = 0;
      if (to && from) {
        pts = k >= 1 ? to.pts : lerpPoly(from.pts, to.pts, k);
        op = from.opacity + (to.opacity - from.opacity) * k;
        tone = to.tone;
        fl = to.float;
      } else if (to) {
        pts = k >= 1 ? to.pts : scaleAround(to.pts, to.c[0], to.c[1], Math.max(0, ease.back(q)));
        op = to.opacity * Math.min(1, q * 1.6);
        tone = to.tone;
        fl = to.float;
      } else if (from && q < 1) {
        pts = scaleAround(from.pts, from.c[0], from.c[1], 1 - k);
        op = from.opacity * (1 - k);
        tone = from.tone;
      }
      if (!pts || op <= 0.001) {
        if (el.getAttribute("d")) el.setAttribute("d", "");
        return;
      }
      const dy = fl && !instant ? Math.sin(s.clock * 1.3 + i * 1.7) * fl : 0;
      el.setAttribute("d", pathOf(pts, 0, dy));
      el.style.opacity = op.toFixed(3);
      el.style.fill = toneVar(tone);
    });
    const total = MORPH + compiled.holds[s.scene];
    segRefs.current.forEach((seg, i) => {
      if (!seg) return;
      const p = i < s.scene ? 1 : i > s.scene ? 0 : instant ? 1 : clamp01(s.elapsed / total);
      seg.style.transform = `scaleX(${p})`;
    });
  }, [compiled, reduced]);

  const goTo = useCallback(
    (n: number) => {
      const s = st.current;
      const count = compiled.scenes.length;
      const next = ((n % count) + count) % count;
      s.prev = s.scene === next ? s.prev : s.scene;
      s.scene = next;
      s.elapsed = 0;
      setScene(next);
      setEnded(false);
      draw();
      s.kick();
    },
    [compiled.scenes.length, draw],
  );

  // loop utama
  useEffect(() => {
    const s = st.current;
    const step = (t: number) => {
      const dt = s.last ? Math.min(0.1, (t - s.last) / 1000) : 0;
      s.last = t;
      const running = active && s.visible && !document.hidden;
      if (!running) {
        // selesaikan transisi yang sedang berjalan, lalu berhenti
        if (s.elapsed < MORPH + MAX_STAGGER && s.visible) {
          s.elapsed += dt;
          draw();
          s.raf = requestAnimationFrame(step);
        } else {
          s.raf = 0;
          s.last = 0;
        }
        return;
      }
      s.elapsed += dt;
      s.clock += dt;
      const total = MORPH + compiled.holds[s.scene];
      if (s.elapsed >= total) {
        if (s.scene === compiled.scenes.length - 1) {
          // satu putaran penuh: berhenti di adegan terakhir, tidak berputar selamanya
          s.elapsed = total;
          draw();
          setPlaying(false);
          setEnded(true);
          s.raf = 0;
          s.last = 0;
          return;
        }
        s.prev = s.scene;
        s.scene += 1;
        s.elapsed = 0;
        setScene(s.scene);
      }
      draw();
      s.raf = requestAnimationFrame(step);
    };
    const kick = () => {
      if (!s.raf) {
        s.last = 0;
        s.raf = requestAnimationFrame(step);
      }
    };
    s.kick = kick;
    const el = rootRef.current;
    const io = new IntersectionObserver(([e]) => {
      s.visible = e.isIntersecting;
      if (s.visible) kick();
    }, { rootMargin: "60px" });
    if (el) io.observe(el);
    const onVis = () => !document.hidden && kick();
    document.addEventListener("visibilitychange", onVis);
    draw();
    kick();
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      if (s.raf) cancelAnimationFrame(s.raf);
      s.raf = 0;
      s.last = 0;
      s.kick = () => {};
    };
  }, [active, compiled, draw]);

  const toggle = () => {
    // tanpa animasi otomatis (reduced motion), tombol ini maju satu langkah
    if (reduced) {
      goTo(scene + 1);
      return;
    }
    if (ended) {
      goTo(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };

  const cur = script.scenes[scene];
  const count = script.scenes.length;

  return (
    <figure ref={rootRef} className={cn("pg-root", className)} aria-label={script.title}>
      {eyebrow && (
        <figcaption className={cn("flex items-baseline justify-between gap-3", compact ? "mb-2" : "mb-3")}>
          <span className="eyebrow text-accent">{eyebrow}</span>
          <span className={cn("truncate font-semibold text-ink", compact ? "text-[12px]" : "text-[13px]")}>{script.title}</span>
        </figcaption>
      )}
      <div className={cn("pg-stage relative overflow-hidden rounded-lg", stageClassName)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden>
          {compiled.ids.map((id, i) => (
            <path key={id} ref={(el) => { pathRefs.current[i] = el; }} className="pg-shape" />
          ))}
          <g key={scene} className="pg-labels">
            {cur.labels?.map((l) => (
              <text
                key={l.id}
                x={l.x}
                y={l.y}
                textAnchor={l.anchor ?? "middle"}
                dominantBaseline="middle"
                style={{ fill: toneVar(l.tone ?? "ink"), fontSize: l.size ?? 9, fontWeight: l.weight ?? 600 } as CSSProperties}
              >
                {l.text}
              </text>
            ))}
          </g>
        </svg>
      </div>
      <div className={cn("flex items-center gap-3", compact ? "mt-2" : "mt-3")}>
        <button
          type="button"
          onClick={toggle}
          aria-label={reduced ? "Langkah berikutnya" : ended ? "Putar ulang penjelas" : playing ? "Jeda penjelas" : "Putar penjelas"}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken text-ink transition-colors hover:bg-tint"
        >
          {reduced ? <ChevronRight className="h-4 w-4" /> : ended ? <RotateCcw className="h-3.5 w-3.5" /> : playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
        </button>
        <div className="flex flex-1 gap-1" role="group" aria-label="Langkah penjelas">
          {script.scenes.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Langkah ${i + 1} dari ${count}`}
              aria-current={i === scene ? "step" : undefined}
              className="group relative h-6 flex-1"
            >
              <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-line-strong/70 transition-[height] group-hover:h-[5px]">
                <span ref={(el) => { segRefs.current[i] = el; }} className="absolute inset-0 origin-left rounded-full bg-accent" style={{ transform: "scaleX(0)" }} />
              </span>
            </button>
          ))}
        </div>
        <span className="tabular shrink-0 text-[12px] font-semibold text-faint">
          {String(scene + 1).padStart(2, "0")}/{String(count).padStart(2, "0")}
        </span>
      </div>
      <p aria-live="polite" className={cn("text-pretty text-ink", compact ? "mt-1.5 min-h-[2.6em] text-[13px] leading-snug" : "mt-2 min-h-[3em] text-[14px] leading-relaxed")}>
        <span key={scene} className="pg-caption inline-block">{cur.caption}</span>
      </p>
      <ol className="sr-only">
        {script.scenes.map((s, i) => <li key={i}>{s.caption}</li>)}
      </ol>
    </figure>
  );
}

/**
 * Satu poligon yang berubah wujud setiap kali `poly` berganti (radar Rasa,
 * sidik jari). Tween 600 ms dari bentuk yang sedang tampil, jadi perubahan
 * beruntun (menggeser Mood Pad) tetap mulus.
 */
export function MorphPath({ poly, duration = 600, className, style }: { poly: Poly; duration?: number; className?: string; style?: CSSProperties }) {
  const ref = useRef<SVGPathElement>(null);
  const target = useMemo(() => resample(poly), [poly]);
  const shown = useRef<Pt[] | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!from || reduced) {
      shown.current = target;
      el.setAttribute("d", pathOf(target));
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = ease.out(clamp01((t - t0) / duration));
      const pts = lerpPoly(from, target, k);
      shown.current = pts;
      el.setAttribute("d", pathOf(pts));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return <path ref={ref} d={pathOf(target)} className={className} style={style} />;
}
