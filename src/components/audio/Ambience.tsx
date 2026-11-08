"use client";

import { useMemo, useRef, type CSSProperties } from "react";
import { Artwork } from "@/components/art/Artwork";
import type { Karya } from "@/lib/core/types";
import { cn, rng } from "@/lib/utils";
import { useLiveBars } from "./useAudioLevel";

/**
 * Nuansa musik: satu adegan per timbre, bukan dekorasi generik.
 * Tempo lagu (--beat) menggerakkan elemen .on-beat; level audio (--amp, --bass)
 * yang ditulis useAudioLevel membuat cahaya ikut bernapas bersama lagu.
 */

export type SceneId = "senja" | "hujan" | "neon" | "pagi";

export const SCENES: Record<SceneId, { name: string; tone: "dark" | "light"; tagline: string }> = {
  senja: { name: "Senja berdebu", tone: "dark", tagline: "Matahari turun di balik gunung, debu menari di cahaya terakhir." },
  hujan: { name: "Hujan di kaca", tone: "dark", tagline: "Gerimis jatuh pelan; setiap ketukan adalah riak di genangan." },
  neon: { name: "Neon kota malam", tone: "dark", tagline: "Jalan raya tanpa ujung, berlari mengikuti tempo." },
  pagi: { name: "Pagi kawung", tone: "light", tagline: "Cahaya pagi berputar pelan, motif kawung bergoyang di tiap ketukan." },
};

export function sceneFor(k: Karya): SceneId {
  switch (k.audio?.timbre) {
    case "acoustic":
      return "hujan";
    case "synth":
      return "neon";
    case "keroncong":
      return "pagi";
    default:
      return "senja";
  }
}

/** Gaya inline yang dibutuhkan wadah nuansa: tempo + level awal. */
export function ambienceVars(k: Karya): CSSProperties {
  return { "--beat": `${60 / (k.audio?.bpm ?? 90)}s`, "--amp": 0, "--bass": 0 } as CSSProperties;
}

export function Ambience({ karya: k, scene, className }: { karya: Karya; scene: SceneId; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {scene === "senja" && <Senja karya={k} />}
      {scene === "hujan" && <Hujan karya={k} />}
      {scene === "neon" && <Neon />}
      {scene === "pagi" && <Pagi />}
    </div>
  );
}

function Senja({ karya: k }: { karya: Karya }) {
  const motes = useMemo(() => {
    const r = rng(k.art.seed * 3);
    return Array.from({ length: 16 }, () => ({ x: r() * 100, y: 55 + r() * 40, s: 1.5 + r() * 2.5, d: 6 + r() * 8, delay: -r() * 10 }));
  }, [k.art.seed]);
  return (
    <>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#1d1433_0%,#4a2547_38%,#b4573f_72%,#f2a65a_100%)]" />
      {/* matahari turun pelan; cahayanya ikut level lagu */}
      <div className="absolute left-[86%] top-[40%] h-40 w-40 -translate-x-1/2 [animation:sun-sink_40s_ease-in-out_infinite]">
        <div
          className="absolute inset-0 rounded-full bg-[radial-gradient(circle,#ffd9a0_0%,#f6a35b_45%,transparent_70%)]"
          style={{ transform: "scale(calc(1.6 + var(--amp) * 0.8))", opacity: "calc(0.55 + var(--amp) * 0.45)" }}
        />
        <div className="absolute inset-[30%] rounded-full bg-[#ffe3b3] shadow-[0_0_60px_#ffb46b]" />
      </div>
      {/* siluet gunung (Merapi dari Kaliurang) */}
      <svg viewBox="0 0 800 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[42%] w-full">
        <path d="M0 200 L0 150 L140 120 L250 135 L360 70 L400 55 L440 72 L540 128 L660 112 L800 140 L800 200 Z" fill="#2a1730" opacity="0.85" />
        <path d="M0 200 L0 170 L180 150 L320 172 L470 146 L620 168 L800 152 L800 200 Z" fill="#170d1f" />
      </svg>
      {/* kabut tipis */}
      <div className="absolute inset-x-[-10%] bottom-[24%] h-10 rounded-[50%] bg-[#f6c39a]/20 blur-2xl [animation:orb-drift_26s_ease-in-out_infinite]" />
      {motes.map((m, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-[#ffe8c7]"
          style={{ left: `${m.x}%`, top: `${m.y}%`, width: m.s, height: m.s, animation: `mote-rise ${m.d}s linear ${m.delay}s infinite`, boxShadow: "0 0 6px #ffd39b" }}
        />
      ))}
      {/* bulir pita kaset */}
      <div className="paper-grain absolute inset-0 opacity-60 mix-blend-overlay" />
    </>
  );
}

function Hujan({ karya: k }: { karya: Karya }) {
  const drops = useMemo(() => {
    const r = rng(k.art.seed * 5);
    return Array.from({ length: 46 }, () => ({ x: r() * 110, h: 40 + r() * 70, d: 0.7 + r() * 0.8, delay: -r() * 2, o: 0.25 + r() * 0.5 }));
  }, [k.art.seed]);
  const ripples = useMemo(() => {
    const r = rng(k.art.seed * 11);
    return Array.from({ length: 6 }, (_, i) => ({ x: 8 + r() * 84, y: 80 + r() * 16, w: 60 + r() * 80, delay: i * 0.5 }));
  }, [k.art.seed]);
  return (
    <>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0c1424_0%,#1b2b42_60%,#2c4058_100%)]" />
      <div className="absolute left-[18%] top-[18%] h-48 w-48 rounded-full bg-[#9db8d9]/20 blur-3xl" style={{ opacity: "calc(0.5 + var(--amp) * 0.5)" }} />
      {drops.map((d, i) => (
        <span
          key={i}
          className="absolute top-0 w-px rounded-full bg-gradient-to-b from-transparent via-[#cfe0f5] to-transparent"
          style={{ left: `${d.x}%`, height: d.h, opacity: d.o, animation: `rain-fall ${d.d}s linear ${d.delay}s infinite`, transform: "rotate(8deg)" }}
        />
      ))}
      {/* genangan: riak muncul tiap ketukan */}
      <div className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-[#0a1220] to-transparent" />
      {ripples.map((p, i) => (
        <span
          key={i}
          className="on-beat absolute rounded-[50%] border border-[#cfe0f5]/60"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.w, height: p.w / 5, animation: `ripple-out calc(var(--beat) * 4) ease-out ${p.delay}s infinite` }}
        />
      ))}
      {/* butir air di kaca */}
      {[12, 34, 71, 88].map((x, i) => (
        <span key={x} className="absolute h-2.5 w-2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#9db8d9_60%,transparent)] opacity-70" style={{ left: `${x}%`, top: `${20 + i * 14}%` }} />
      ))}
    </>
  );
}

function Neon() {
  const windows = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: 28 }, () => ({ x: r() * 100, y: 62 + r() * 22, d: 1.5 + r() * 3, delay: -r() * 3 }));
  }, []);
  return (
    <>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#07041a_0%,#1d0b3d_55%,#3b0f4f_70%,#07041a_100%)]" />
      {/* matahari neon bergaris */}
      <div className="absolute left-[86%] top-[14%] h-40 w-40 -translate-x-1/2" style={{ filter: "drop-shadow(0 0 calc(18px + var(--amp) * 40px) #ff4fa3)" }}>
        <div className="h-full w-full rounded-full bg-[linear-gradient(180deg,#ffd166_0%,#ff7a59_45%,#ff2e88_100%)] [mask-image:repeating-linear-gradient(180deg,#000_0_10px,transparent_10px_14px)]" />
      </div>
      {/* gedung kota */}
      <svg viewBox="0 0 800 120" preserveAspectRatio="none" className="absolute inset-x-0 top-[50%] h-[22%] w-full">
        <path d="M0 120 V70 H40 V40 H70 V80 H110 V25 H150 V60 H190 V45 H230 V85 H280 V30 H300 V10 H320 V30 H350 V70 H400 V50 H440 V90 H480 V35 H530 V65 H570 V20 H610 V75 H660 V50 H700 V80 H740 V40 H800 V120 Z" fill="#0d0620" />
      </svg>
      {windows.map((w, i) => (
        <span key={i} className="absolute h-1 w-1.5 bg-[#ffd166]" style={{ left: `${w.x}%`, top: `${w.y - 12}%`, animation: `twinkle ${w.d}s ease-in-out ${w.d * -1}s infinite` }} />
      ))}
      {/* jalan raya grid: berlari mengikuti tempo */}
      <div className="absolute inset-x-[-20%] bottom-0 h-[34%] [perspective:220px]">
        <div
          className="on-beat absolute inset-0 origin-top [transform:rotateX(62deg)] [background-image:linear-gradient(#ff4fa3_1px,transparent_1px),linear-gradient(90deg,#8b5cf6_1px,transparent_1px)] [background-size:64px_64px]"
          style={{ animation: "grid-run calc(var(--beat) * 2) linear infinite", opacity: "calc(0.55 + var(--bass) * 0.45)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07041a] via-transparent to-transparent" />
      </div>
    </>
  );
}

function Pagi() {
  const motifs = [
    { x: 8, y: 58, s: 54, r: 10 },
    { x: 22, y: 20, s: 34, r: -14 },
    { x: 78, y: 62, s: 62, r: 20 },
    { x: 90, y: 18, s: 40, r: 0 },
    { x: 55, y: 80, s: 30, r: 30 },
    { x: 40, y: 10, s: 26, r: -20 },
  ];
  return (
    <>
      <div className="absolute inset-0 bg-[linear-gradient(160deg,#fff8e6_0%,#f6ead0_45%,#dcebcf_100%)]" />
      {/* sinar pagi berputar sangat pelan */}
      <div className="absolute -left-[30%] -top-[60%] h-[180%] w-[110%] opacity-50 [animation:rays-turn_90s_linear_infinite] [background:repeating-conic-gradient(from_0deg,rgba(255,214,120,0.35)_0deg_6deg,transparent_6deg_18deg)] [mask-image:radial-gradient(circle,#000_10%,transparent_65%)]" />
      <div className="absolute left-[8%] top-[6%] h-36 w-36 rounded-full bg-[radial-gradient(circle,#ffe39a,transparent_65%)]" style={{ transform: "scale(calc(1 + var(--amp) * 0.35))" }} />
      {/* motif kawung bergoyang di tiap ketukan */}
      {motifs.map((m, i) => (
        <svg
          key={i}
          viewBox="-20 -20 40 40"
          className="on-beat absolute text-[#7a8f4e]"
          style={{ left: `${m.x}%`, top: `${m.y}%`, width: m.s, height: m.s, "--r": `${m.r}deg`, animation: `beat-bob calc(var(--beat) * 2) ease-in-out ${i * -0.3}s infinite`, opacity: 0.35 } as CSSProperties}
        >
          {[0, 90, 180, 270].map((a) => (
            <ellipse key={a} cx="0" cy="-9" rx="5.5" ry="9" fill="currentColor" transform={`rotate(${a})`} />
          ))}
          <circle r="2.2" fill="#fff8e6" />
        </svg>
      ))}
    </>
  );
}

/** Piringan hitam dengan sampul sebagai label; berputar saat diputar, lengan jarum ikut turun. */
export function Vinyl({ karya: k, spinning, size = 192 }: { karya: Karya; spinning: boolean; size?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size * 1.12, height: size }}>
      <div
        className="absolute left-0 top-0 rounded-full shadow-[0_24px_50px_-18px_rgba(0,0,0,0.7)] [background:repeating-radial-gradient(circle,#141018_0_2px,#1f1a26_2px_3px)]"
        style={{ width: size, height: size, animation: "vinyl-spin 1.8s linear infinite", animationPlayState: spinning ? "running" : "paused" }}
      >
        <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_200deg,transparent_0deg,rgba(255,255,255,0.12)_30deg,transparent_60deg,transparent_180deg,rgba(255,255,255,0.08)_210deg,transparent_240deg)]" />
        <div className="absolute inset-[30%] overflow-hidden rounded-full ring-2 ring-black/40">
          <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full" grain={false} />
        </div>
        <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#e8e3da]" />
      </div>
      {/* lengan jarum */}
      <div
        className="absolute right-0 top-[4%] h-[62%] w-2 origin-top rounded-full bg-gradient-to-b from-[#d9d4cb] to-[#8f8a82] shadow-md transition-transform duration-700 ease-[var(--ease-emphasized)]"
        style={{ transform: spinning ? "rotate(24deg)" : "rotate(6deg)" }}
      >
        <span className="absolute -top-1.5 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-[#bfb9ae]" />
        <span className="absolute -bottom-1 left-1/2 h-3 w-2.5 -translate-x-1/2 rounded-sm bg-[#3b3640]" />
      </div>
    </div>
  );
}

/** Bar frekuensi hidup dari analyser. Diam = bentuk istirahat yang tenang. */
export function LiveBars({ active, bars = 28, className }: { active: boolean; bars?: number; className?: string }) {
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  useLiveBars(refs, active);
  return (
    <div aria-hidden className={cn("flex h-10 items-end gap-[3px]", className)}>
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="h-full flex-1 origin-bottom rounded-full bg-current opacity-80 transition-transform duration-75"
          style={{ transform: `scaleY(${0.12 + ((i * 7) % 5) * 0.03})` }}
        />
      ))}
    </div>
  );
}
