"use client";

import { memo } from "react";
import type { Suasana } from "../suasana/tema";

/**
 * Latar tiap tempat sebagai SVG 1000 × 560. Kursi (untuk avatar) didaftarkan
 * di KURSI; avatar diletakkan di atas SVG sebagai persentase, jadi adegan
 * ikut mengecil di layar HP. Lampu meja menyala saat fase fokus, langit di
 * jendela mengikuti jam lokal.
 */

export const W = 1000;
export const H = 560;
export interface Kursi {
  x: number;
  y: number;
  /** area (rumah: meja belajar, meja kerja, sofa istirahat) */
  area?: "belajar" | "kerja" | "sofa";
}

export interface LatarProps {
  s: Suasana;
  hour: number;
  fokus: boolean;
  /** meja yang sedang kamu tempati (rumah) */
  meja?: "belajar" | "kerja";
}

/** Warna langit menurut jam lokal. */
export function langit(hour: number): { top: string; bottom: string; malam: boolean } {
  if (hour < 5 || hour >= 19) return { top: "#070b22", bottom: "#1c1a46", malam: true };
  if (hour < 8) return { top: "#ffb38a", bottom: "#ffe2c4", malam: false };
  if (hour < 16) return { top: "#6fb2ff", bottom: "#cfe7ff", malam: false };
  if (hour < 18) return { top: "#ff9a6b", bottom: "#ffd29a", malam: false };
  return { top: "#5a2f8f", bottom: "#ff8a6b", malam: false };
}

function acak(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}
const SPINE = ["#6b2e2a", "#2f4a3a", "#7a5a2e", "#2a3550", "#5a2f4f", "#8a6a3a", "#3d5c4a", "#9a5b3a"];

function RakBuku({ x, y, w, h, seed }: { x: number; y: number; w: number; h: number; seed: number }) {
  const r = acak(seed);
  const rows = Math.floor(h / 62);
  const out: React.ReactNode[] = [];
  for (let k = 0; k < rows; k++) {
    const by = y + 8 + k * 62;
    let bx = x + 8;
    while (bx < x + w - 14) {
      const bw = 7 + Math.floor(r() * 8);
      const bh = 34 + Math.floor(r() * 18);
      out.push(<rect key={`${k}-${bx}`} x={bx} y={by + 50 - bh} width={bw} height={bh} rx="1" fill={SPINE[Math.floor(r() * SPINE.length)]} />);
      bx += bw + 1;
    }
    out.push(<rect key={`p${k}`} x={x} y={by + 50} width={w} height="7" fill="#3b2617" />);
  }
  return (
    <g>
      <rect x={x - 6} y={y - 8} width={w + 12} height={h + 14} fill="#24170e" />
      {out}
    </g>
  );
}

function Jendela({ x, y, w, h, hour, arch, id }: { x: number; y: number; w: number; h: number; hour: number; arch?: boolean; id: string }) {
  const sky = langit(hour);
  const d = arch ? `M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h} Z` : `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
  return (
    <g>
      <defs>
        <linearGradient id={`langit-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="1" stopColor={sky.bottom} />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#langit-${id})`} />
      {sky.malam && [0.2, 0.5, 0.75, 0.35, 0.62].map((k, n) => <circle key={n} cx={x + w * k} cy={y + 20 + n * 13} r="1.3" fill="#fff" opacity="0.8" />)}
      <path d={d} fill="none" stroke="#2b1c11" strokeWidth="8" />
      <line x1={x + w / 2} y1={y + (arch ? 6 : 0)} x2={x + w / 2} y2={y + h} stroke="#2b1c11" strokeWidth="5" />
      <line x1={x} y1={y + h * 0.55} x2={x + w} y2={y + h * 0.55} stroke="#2b1c11" strokeWidth="5" />
    </g>
  );
}

/** Lampu meja: tudung dan pendar yang menyala saat fokus. */
function LampuMeja({ x, y, warna, glow, on }: { x: number; y: number; warna: string; glow: string; on: boolean }) {
  return (
    <g>
      <ellipse className="sh-lampu-meja" cx={x} cy={y + 26} rx="56" ry="20" fill={glow} opacity={on ? 0.32 : 0} />
      <rect x={x - 1.5} y={y} width="3" height="20" fill="#c9a86a" />
      <polygon points={`${x - 16},${y + 2} ${x + 16},${y + 2} ${x + 10},${y - 10} ${x - 10},${y - 10}`} fill={warna} />
      <ellipse cx={x} cy={y + 2} rx="16" ry="3" fill={on ? glow : "#333"} opacity={on ? 1 : 0.6} />
    </g>
  );
}

// ── Perpustakaan ───────────────────────────────────────────────────────

export const KURSI_PERPUS: Kursi[] = [
  ...[170, 270, 370].map((x) => ({ x, y: 352 })),
  ...[630, 730, 830].map((x) => ({ x, y: 352 })),
  ...[170, 270, 370].map((x) => ({ x, y: 452 })),
  ...[630, 730, 830].map((x) => ({ x, y: 452 })),
  { x: 66, y: 500 },
  { x: 934, y: 500 },
];

export const LatarPerpus = memo(function LatarPerpus({ s, hour, fokus }: LatarProps) {
  const sky = langit(hour);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width={W} height="330" fill="#15201a" />
      <rect y="330" width={W} height="230" fill="#3a2717" />
      {Array.from({ length: 12 }, (_, n) => <line key={n} x1="0" y1={340 + n * 20} x2={W} y2={340 + n * 20} stroke="#2b1c11" strokeWidth="1.5" />)}
      <RakBuku x={30} y={40} w={300} h={260} seed={7} />
      <RakBuku x={670} y={40} w={300} h={260} seed={19} />
      <Jendela x={410} y={30} w={180} h={270} hour={hour} arch id="perpus" />
      {!sky.malam && <polygon points="430,300 570,300 690,560 330,560" fill={s.accent} opacity="0.07" />}
      <ellipse cx="500" cy="520" rx="260" ry="34" fill="#4a2a2a" opacity="0.6" />
      {[[110, 430], [570, 890]].map(([a, b]) => (
        <g key={a}>
          <rect x={a} y={392} width={b - a} height="34" rx="4" fill="#5a3a22" />
          <rect x={a} y={392} width={b - a} height="6" rx="3" fill="#7a5232" />
          {[a + 60, (a + b) / 2, b - 60].map((x) => (
            <LampuMeja key={x} x={x} y={366} warna={s.accent2} glow={s.accent} on={fokus} />
          ))}
          {[a + 20, (a + b) / 2 - 40, b - 110].map((x, n) => (
            <rect key={x} x={x} y={396} width="34" height="5" fill={n === 1 ? "#e9dfc8" : "#d8cbb0"} transform={`rotate(${n * 4 - 4} ${x} 396)`} />
          ))}
        </g>
      ))}
      {[66, 934].map((x) => (
        <g key={x}>
          <rect x={x - 34} y={490} width="68" height="44" rx="12" fill="#5a2f2f" />
          <rect x={x - 38} y={474} width="76" height="22" rx="10" fill="#6e3a3a" />
        </g>
      ))}
    </svg>
  );
});

// ── Kafe ───────────────────────────────────────────────────────────────

export const KURSI_KAFE: Kursi[] = [
  ...[110, 190, 270, 350].map((x) => ({ x, y: 296 })),
  { x: 150, y: 420 }, { x: 230, y: 470 },
  { x: 380, y: 430 }, { x: 460, y: 480 },
  { x: 590, y: 420 }, { x: 670, y: 470 },
  { x: 800, y: 440 }, { x: 880, y: 490 },
  { x: 760, y: 312 }, { x: 860, y: 312 },
];

export const LatarKafe = memo(function LatarKafe({ s, hour, fokus }: LatarProps) {
  const sky = langit(hour);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <pattern id="bata" width="40" height="20" patternUnits="userSpaceOnUse">
          <rect width="40" height="20" fill="#4a2a1c" />
          <rect x="1" y="1" width="38" height="8" fill="#5a3322" />
          <rect x="-19" y="11" width="38" height="8" fill="#55301f" />
          <rect x="21" y="11" width="38" height="8" fill="#55301f" />
        </pattern>
      </defs>
      <rect width={W} height="330" fill="url(#bata)" />
      <rect y="330" width={W} height="230" fill="#2a1a12" />
      {Array.from({ length: 10 }, (_, n) => <rect key={n} x={n * 100} y="330" width="100" height="230" fill={n % 2 ? "#2f1d14" : "#26170f"} />)}
      {/* jendela besar ke jalan, dengan orang lewat */}
      <clipPath id="kaca-kafe">
        <rect x="40" y="50" width="400" height="210" />
      </clipPath>
      <g>
        <rect x="40" y="50" width="400" height="210" fill={sky.top} />
        <rect x="40" y="170" width="400" height="90" fill={sky.malam ? "#14152a" : "#7d8a96"} />
        <g clipPath="url(#kaca-kafe)">
        <g className="sh-geser-x" style={{ ["--dur" as string]: "26s" }}>
          {Array.from({ length: 12 }, (_, n) => (
            <g key={n} transform={`translate(${40 + n * 70} ${sky.malam ? 196 : 200})`} opacity="0.55">
              <circle cx="0" cy="0" r="7" fill="#1a1a22" />
              <rect x="-7" y="7" width="14" height="30" rx="5" fill="#1a1a22" />
            </g>
          ))}
        </g>
        </g>
        <rect x="36" y="46" width="408" height="218" fill="none" stroke="#1d1410" strokeWidth="10" />
        <line x1="240" y1="46" x2="240" y2="264" stroke="#1d1410" strokeWidth="6" />
        <rect x="30" y="262" width="420" height="16" fill="#6b4126" />
      </g>
      {/* papan menu kapur */}
      <g>
        <rect x="640" y="40" width="300" height="140" rx="6" fill="#1b2420" stroke="#6b4126" strokeWidth="8" />
        <text x="790" y="78" textAnchor="middle" fontSize="20" fill="#f2dcc2" fontFamily="Georgia, serif" fontStyle="italic">
          kopi · teh · roti
        </text>
        {["kopi susu ...... 18", "teh tarik ....... 15", "roti bakar ...... 20"].map((t, n) => (
          <text key={t} x="672" y={110 + n * 22} fontSize="14" fill="#f2dcc2" opacity="0.75" fontFamily="ui-monospace, monospace">
            {t}
          </text>
        ))}
      </g>
      {/* meja bar dan mesin kopi */}
      <rect x="620" y="230" width="360" height="70" fill="#5a3522" />
      <rect x="620" y="226" width="360" height="10" fill="#8a5a38" />
      <g transform="translate(860 170)">
        <rect width="80" height="58" rx="6" fill="#c9c4bb" />
        <rect x="10" y="12" width="60" height="14" rx="3" fill="#2b2622" />
        <rect x="24" y="30" width="8" height="14" fill="#2b2622" />
        <rect x="48" y="30" width="8" height="14" fill="#2b2622" />
        <circle cx="62" cy="19" r="3" fill={fokus ? s.accent : "#555"} />
      </g>
      {[660, 700, 740].map((x) => (
        <path key={x} d={`M${x} 206 h22 v14 c0 6 -4 8 -11 8 c-7 0 -11 -2 -11 -8 z`} fill="#efe7dc" />
      ))}
      {/* bangku jendela */}
      <rect x="60" y="300" width="360" height="12" rx="4" fill="#6b4126" />
      {/* meja bundar */}
      {[[190, 445], [420, 455], [630, 445], [840, 465]].map(([x, y]) => (
        <g key={x}>
          <ellipse cx={x} cy={y + 34} rx="38" ry="8" fill="#000" opacity="0.25" />
          <rect x={x - 3} y={y} width="6" height="34" fill="#2a1a12" />
          <ellipse cx={x} cy={y} rx="46" ry="14" fill="#8a5a38" />
          <path d={`M${x - 6} ${y - 6} h12 v8 c0 4 -3 5 -6 5 c-3 0 -6 -1 -6 -5 z`} fill="#efe7dc" />
        </g>
      ))}
    </svg>
  );
});

// ── Taman ──────────────────────────────────────────────────────────────

export const KURSI_TAMAN: Kursi[] = [
  ...[150, 210, 270].map((x) => ({ x, y: 352 })),
  ...[470, 530, 590].map((x) => ({ x, y: 318 })),
  ...[770, 830, 890].map((x) => ({ x, y: 372 })),
  { x: 380, y: 470 }, { x: 450, y: 495 }, { x: 530, y: 470 }, { x: 600, y: 495 },
];

function Pohon({ x, y, k, warna }: { x: number; y: number; k: number; warna: string[] }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <rect x="-9" y="-10" width="18" height="90" fill="#3a2a1a" />
      <polygon points="0,-140 60,-60 40,-20 -40,-20 -60,-60" fill={warna[0]} />
      <polygon points="-50,-80 0,-150 30,-110 -10,-60" fill={warna[1]} />
      <polygon points="10,-90 70,-50 30,-10 -20,-40" fill={warna[2]} opacity="0.9" />
    </g>
  );
}

export const LatarTaman = memo(function LatarTaman({ s, hour }: LatarProps) {
  const sky = langit(hour);
  const daun = sky.malam ? ["#1f3a27", "#294a31", "#18301f"] : ["#4f8a3e", "#6aa54a", "#3c7434"];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="langit-taman" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="1" stopColor={sky.bottom} />
        </linearGradient>
      </defs>
      <rect width={W} height="250" fill="url(#langit-taman)" />
      {sky.malam ? <circle cx="820" cy="70" r="26" fill="#fff4cc" /> : <circle cx="820" cy="80" r="34" fill="#fff1b0" opacity="0.9" />}
      <path d="M0 230 C120 190 220 210 330 196 C450 180 560 220 680 200 C800 182 900 206 1000 190 V260 H0 Z" fill={sky.malam ? "#0f2418" : "#3f7a46"} />
      <rect y="240" width={W} height="320" fill={sky.malam ? "#122a1b" : "#5b9a4c"} />
      <path d="M440 560 C470 470 560 420 640 380 C700 350 760 320 820 300" stroke={sky.malam ? "#2a3a2c" : "#d8c49a"} strokeWidth="46" fill="none" strokeLinecap="round" opacity="0.8" />
      <ellipse cx="760" cy="500" rx="150" ry="36" fill={sky.malam ? "#0f2235" : "#6fb2d6"} />
      <ellipse cx="740" cy="496" rx="40" ry="8" fill="#fff" opacity="0.18" className="sh-ketuk" />
      <Pohon x={90} y={250} k={1.25} warna={daun} />
      <Pohon x={660} y={238} k={0.9} warna={daun} />
      <Pohon x={960} y={262} k={1.1} warna={daun} />
      {/* bangku kayu */}
      {[[210, 352], [530, 318], [830, 372]].map(([x, y]) => (
        <g key={x}>
          <rect x={x - 90} y={y + 18} width="180" height="10" rx="3" fill="#8a5a32" />
          <rect x={x - 90} y={y - 14} width="180" height="8" rx="3" fill="#7a4e2a" />
          <rect x={x - 80} y={y + 26} width="6" height="22" fill="#3a2a1a" />
          <rect x={x + 74} y={y + 26} width="6" height="22" fill="#3a2a1a" />
        </g>
      ))}
      {/* tikar piknik */}
      <polygon points="330,450 660,450 690,530 300,530" fill={s.accent2} opacity="0.75" />
      {/* lampu taman */}
      {[[330, 260], [960, 300]].map(([x, y]) => (
        <g key={x}>
          <rect x={x - 3} y={y} width="6" height="110" fill="#22262e" />
          <rect x={x - 10} y={y - 16} width="20" height="18" rx="3" fill={sky.malam ? "#ffe9a6" : "#3a3f4a"} />
          {sky.malam && <circle cx={x} cy={y - 8} r="50" fill="#ffe9a6" opacity="0.12" />}
        </g>
      ))}
    </svg>
  );
});

// ── Kereta malam ───────────────────────────────────────────────────────

export const KURSI_KERETA: Kursi[] = [
  ...[110, 330, 560, 790].flatMap((x) => [{ x, y: 300 }, { x: x + 90, y: 300 }]),
  ...[110, 330, 560, 790].flatMap((x) => [{ x, y: 440 }, { x: x + 90, y: 440 }]),
];

export const LatarKereta = memo(function LatarKereta({ s, fokus }: LatarProps) {
  // Kereta malam selalu malam di luar jendela, apa pun jamnya.
  const sky = langit(23);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width={W} height={H} fill="#1a1c30" />
      <rect width={W} height="40" fill="#121426" />
      {[120, 360, 600, 840].map((x) => (
        <rect key={x} x={x - 60} y="14" width="120" height="10" rx="5" fill={fokus ? "#3a3e5c" : s.accent} opacity={fokus ? 0.8 : 0.85} />
      ))}
      {/* deret jendela dengan pemandangan bergerak */}
      <clipPath id="kaca-kereta">
        {[40, 280, 520, 760].map((x) => <rect key={x} x={x} y="62" width="200" height="140" rx="22" />)}
      </clipPath>
      <g clipPath="url(#kaca-kereta)">
        <rect width={W} height="220" fill={sky.malam ? "#0a0c22" : sky.top} />
        <g className="sh-geser-x" style={{ ["--dur" as string]: "18s" }}>
          <path d={`M0 200 ${Array.from({ length: 41 }, (_, n) => `L${n * 50} ${150 + (n % 3) * 14 - (n % 5) * 8}`).join(" ")} L2000 200 Z`} fill={sky.malam ? "#14183a" : "#55707e"} />
          {sky.malam && Array.from({ length: 60 }, (_, n) => <circle key={n} cx={(n * 37) % 2000} cy={170 + (n % 4) * 7} r="1.6" fill={n % 3 ? s.accent : "#fff"} />)}
        </g>
        <g className="sh-geser-x" style={{ ["--dur" as string]: "4s" }}>
          {Array.from({ length: 8 }, (_, n) => <rect key={n} x={n * 250} y="60" width="8" height="150" fill="#05060f" opacity="0.7" />)}
        </g>
      </g>
      {[40, 280, 520, 760].map((x) => <rect key={x} x={x} y="62" width="200" height="140" rx="22" fill="none" stroke="#2b2f4a" strokeWidth="8" />)}
      <rect y="210" width={W} height="10" fill="#2b2f4a" />
      {/* lorong */}
      <polygon points="0,560 1000,560 1000,380 0,380" fill="#14162a" />
      <rect y="372" width={W} height="16" fill="#23263d" />
      {/* meja lipat di antara kursi berhadapan */}
      {[155, 375, 605, 835].map((x) => (
        <g key={x}>
          <rect x={x - 60} y="320" width="120" height="18" rx="4" fill="#3a3550" />
          <rect x={x - 60} y="458" width="120" height="18" rx="4" fill="#3a3550" />
          <circle cx={x + 30} cy="326" r="6" fill={s.accent} opacity={fokus ? 0.9 : 0.4} />
        </g>
      ))}
      {/* sandaran kursi */}
      {[110, 200, 330, 420, 560, 650, 790, 880].map((x) => (
        <g key={x}>
          <rect x={x - 34} y="240" width="68" height="48" rx="12" fill="#4a2232" />
          <rect x={x - 34} y="384" width="68" height="44" rx="12" fill="#4a2232" />
        </g>
      ))}
    </svg>
  );
});

// ── Rumah: meja belajar & meja kerja ───────────────────────────────────

export const KURSI_RUMAH: Kursi[] = [
  ...[110, 220, 330].map((x) => ({ x, y: 420, area: "belajar" as const })),
  ...[670, 780, 890].map((x) => ({ x, y: 420, area: "kerja" as const })),
  ...[440, 500, 560].map((x) => ({ x, y: 498, area: "sofa" as const })),
];

export const LatarRumah = memo(function LatarRumah({ s, hour, fokus, meja }: LatarProps) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
      <rect width={W} height="340" fill="#2a2420" />
      <rect y="340" width={W} height="220" fill="#4a3424" />
      {Array.from({ length: 14 }, (_, n) => <line key={n} x1={n * 76} y1="340" x2={n * 76 - 40} y2="560" stroke="#3a281b" strokeWidth="2" />)}
      <Jendela x={400} y={60} w={200} h={160} hour={hour} id="rumah" />
      <rect x="390" y="50" width="22" height="190" fill="#6a2f3a" />
      <rect x="588" y="50" width="22" height="190" fill="#6a2f3a" />
      {/* rak & poster */}
      <rect x="660" y="80" width="160" height="10" fill="#6b4a2f" />
      {[672, 690, 704, 722, 740].map((x, n) => <rect key={x} x={x} y={46 + (n % 2) * 6} width={14} height={34 - (n % 2) * 6} fill={SPINE[n]} />)}
      <rect x="120" y="70" width="110" height="140" fill="#f2e6d0" transform="rotate(-2 175 140)" />
      <circle cx="175" cy="125" r="30" fill={s.accent} opacity="0.6" transform="rotate(-2 175 140)" />
      <polygon points="140,190 175,150 210,190" fill="#3f8a5a" transform="rotate(-2 175 140)" />
      {/* karpet & sofa (tempat rehat) */}
      <ellipse cx="500" cy="520" rx="170" ry="30" fill="#7a3a4a" opacity="0.7" />
      <rect x="400" y="468" width="200" height="40" rx="14" fill="#5a6b8a" />
      <rect x="392" y="446" width="216" height="26" rx="12" fill="#6a7b9a" />
      {/* meja belajar */}
      <g opacity={meja === "kerja" ? 0.75 : 1}>
        <rect x="50" y="346" width="340" height="18" rx="3" fill="#a8774a" />
        <rect x="62" y="364" width="10" height="70" fill="#7a5232" />
        <rect x="368" y="364" width="10" height="70" fill="#7a5232" />
        {[90, 104, 116].map((x, n) => <rect key={x} x={x} y={306 + n * 2} width="12" height={40 - n * 2} fill={SPINE[n + 2]} />)}
        <rect x="150" y="334" width="90" height="12" fill="#f4efe2" transform="rotate(-3 195 340)" />
        <line x1="195" y1="334" x2="195" y2="346" stroke="#c9c0ad" transform="rotate(-3 195 340)" />
        <rect x="270" y="320" width="16" height="26" rx="3" fill="#5a6b8a" />
        {[272, 277, 282].map((x, n) => <rect key={x} x={x} y={304 + n * 3} width="3" height="20" fill={[s.accent, "#e0605a", "#9ad1ff"][n]} />)}
        <LampuMeja x={340} y={316} warna="#3a3530" glow="#ffd27a" on={fokus && meja !== "kerja"} />
        <text x="220" y="458" textAnchor="middle" fontSize="13" fontWeight="700" fill="#ffd27a" opacity="0.85">
          MEJA BELAJAR
        </text>
      </g>
      {/* meja kerja */}
      <g opacity={meja === "belajar" ? 0.75 : 1}>
        <rect x="610" y="346" width="340" height="18" rx="3" fill="#3a3f4a" />
        <rect x="622" y="364" width="10" height="70" fill="#22262e" />
        <rect x="928" y="364" width="10" height="70" fill="#22262e" />
        {[[680, 260], [800, 268]].map(([x, y], n) => (
          <g key={x}>
            <rect x={x} y={y} width={n ? 96 : 110} height={n ? 64 : 72} rx="5" fill="#0d1119" stroke="#2a3242" strokeWidth="4" />
            <rect x={x + 6} y={y + 6} width={(n ? 96 : 110) - 12} height={(n ? 64 : 72) - 12} rx="2" fill={fokus && meja !== "belajar" ? "#7ee0c3" : "#1a2333"} opacity={fokus && meja !== "belajar" ? 0.35 : 1} className="sh-lampu-meja" />
            {[0, 1, 2, 3].map((k) => <rect key={k} x={x + 12} y={y + 14 + k * 11} width={20 + ((k * 23) % 50)} height="4" rx="2" fill="#7ee0c3" opacity="0.55" />)}
            <rect x={x + (n ? 44 : 51)} y={y + (n ? 64 : 72)} width="8" height="14" fill="#2a3242" />
          </g>
        ))}
        <rect x="700" y="336" width="130" height="10" rx="3" fill="#1a2333" />
        <path d="M880 322 h20 v18 c0 5 -4 7 -10 7 c-6 0 -10 -2 -10 -7 z" fill="#c9b8ff" />
        <text x="780" y="458" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7ee0c3" opacity="0.85">
          MEJA KERJA
        </text>
      </g>
    </svg>
  );
});
