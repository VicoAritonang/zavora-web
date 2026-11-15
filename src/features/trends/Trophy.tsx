"use client";

import { useReducedMotion } from "motion/react";
import { useId, type ReactNode } from "react";
import type { TrendVibe } from "@/lib/core/types";
import { cn } from "@/lib/utils";
import type { Tier } from "./themes";

/**
 * Piala tiap Trend digambar sebagai SVG: payung (Hujan), labu (Malam Seram),
 * daun (Daun Gugur), manusia salju (Musim Salju), obor (Merdeka), dan bintang
 * (Kembang Api). Logam berganti menurut tingkat; aksen mengikuti nuansa.
 */

const METAL: Record<Tier | "terkunci", [string, string, string, string]> = {
  emas: ["#fff6cf", "#f6c64e", "#c1872a", "#6f4610"],
  perak: ["#ffffff", "#e3e8f1", "#a2abbd", "#566074"],
  perunggu: ["#ffe2c7", "#e39b5c", "#a65d2b", "#55290c"],
  terkunci: ["#4a4560", "#363149", "#24202f", "#14121b"],
};

const DROP = "M0 -5 C2.5 -1.5 3.5 0.5 3.5 2 A3.5 3.5 0 0 1 -3.5 2 C-3.5 0.5 -2.5 -1.5 0 -5 Z";
const SPARK = "M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2 Z";

const STAR = Array.from({ length: 16 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 8;
  const r = i % 2 ? 15 : 36;
  return `${(60 + Math.cos(a) * r).toFixed(1)} ${(56 + Math.sin(a) * r).toFixed(1)}`;
}).join(" L");

export function Trophy({
  vibe,
  tier = "emas",
  accent = "#ffd56b",
  size = 120,
  locked,
  title,
  className,
}: {
  vibe: TrendVibe;
  tier?: Tier;
  accent?: string;
  size?: number;
  locked?: boolean;
  title?: string;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const reduced = useReducedMotion();
  const live = !reduced && !locked;
  const [c0, c1, c2, c3] = METAL[locked ? "terkunci" : tier];
  const m = `url(#m${uid})`;
  const md = `url(#d${uid})`;
  const ac = locked ? c1 : accent;

  /** animasi SMIL hanya bila gerak diizinkan */
  const anim = (node: ReactNode) => (live ? node : null);

  const tops: Record<TrendVibe, ReactNode> = {
    hujan: (
      <>
        <path d="M60 30 V20" stroke={c1} strokeWidth="3" strokeLinecap="round" />
        <circle cx="60" cy="18" r="3" fill={m} />
        <path d="M60 66 V114" stroke={c2} strokeWidth="3.4" />
        <circle cx="60" cy="100" r="3.2" fill={md} />
        <path
          d="M14 66 Q60 -6 106 66 Q96.8 58 87.6 66 Q78.4 58 69.2 66 Q60 58 50.8 66 Q41.6 58 32.4 66 Q23.2 58 14 66 Z"
          fill={m}
        />
        <g stroke="#000" strokeOpacity="0.18" strokeWidth="1.2" fill="none">
          <path d="M60 30 Q40 42 32.4 66" />
          <path d="M60 30 Q53 46 50.8 66" />
          <path d="M60 30 Q67 46 69.2 66" />
          <path d="M60 30 Q80 42 87.6 66" />
        </g>
        <path d="M24 58 Q38 34 56 30" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" fill="none" />
        {[
          [24, 84, 0],
          [97, 90, 0.5],
          [34, 102, 1],
        ].map(([x, y, d]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d={DROP} fill={ac}>
              {anim(<animateTransform attributeName="transform" type="translate" values="0 -8; 0 10" dur="1.5s" begin={`${d}s`} repeatCount="indefinite" />)}
              {anim(<animate attributeName="opacity" values="0;1;0" dur="1.5s" begin={`${d}s`} repeatCount="indefinite" />)}
            </path>
          </g>
        ))}
      </>
    ),
    seram: (
      <>
        <path d="M56 50 Q55 40 61 33 Q64 31 67 34 Q61 40 63 50 Z" fill={md} />
        <ellipse cx="60" cy="81" rx="44" ry="32" fill={m} />
        <g stroke="#000" strokeOpacity="0.16" strokeWidth="1.4" fill="none">
          <ellipse cx="60" cy="81" rx="29" ry="32" />
          <ellipse cx="60" cy="81" rx="12" ry="32" />
        </g>
        <ellipse cx="38" cy="66" rx="8" ry="12" fill="#fff" opacity="0.25" transform="rotate(-25 38 66)" />
        <g fill={ac}>
          {anim(<animate attributeName="opacity" values="1;0.7;0.95;0.75;1" dur="1.8s" repeatCount="indefinite" />)}
          <g filter={`url(#g${uid})`} opacity="0.8">
            <path d="M40 76 L50 64 L54 78 Z M80 76 L70 64 L66 78 Z M36 90 Q60 110 84 90 L78 94 L73 90 L66 97 L60 92 L54 97 L47 90 L42 94 Z" />
          </g>
          <path d="M40 76 L50 64 L54 78 Z M80 76 L70 64 L66 78 Z M57 86 L60 81 L63 86 Z M36 90 Q60 110 84 90 L78 94 L73 90 L66 97 L60 92 L54 97 L47 90 L42 94 Z" />
        </g>
      </>
    ),
    gugur: (
      <>
        <path d="M60 92 Q63 104 60 114" stroke={md} strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <g>
          {anim(<animateTransform attributeName="transform" type="rotate" values="-4 60 92; 4 60 92; -4 60 92" dur="4.5s" repeatCount="indefinite" />)}
          <path d="M60 14 L67 34 L78 28 L75 46 L94 38 L88 52 L104 56 L84 70 L90 80 L70 76 L66 96 L60 92 L54 96 L50 76 L30 80 L36 70 L16 56 L32 52 L26 38 L45 46 L42 28 L53 34 Z" fill={m} strokeLinejoin="round" />
          <g stroke="#000" strokeOpacity="0.2" strokeWidth="1.2" fill="none">
            <path d="M60 92 L60 22 M60 72 L90 44 M60 72 L30 44 M60 82 L92 66 M60 82 L28 66" />
          </g>
          <path d="M44 34 L52 40" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform="translate(98 96) rotate(30)">
          <path d="M0 -7 Q6 -1 0 7 Q-6 -1 0 -7 Z" fill={ac}>
            {anim(<animateTransform attributeName="transform" type="translate" values="0 -6; -6 10; 0 -6" dur="3.2s" repeatCount="indefinite" />)}
          </path>
        </g>
      </>
    ),
    salju: (
      <>
        <path d="M40 88 L24 74 M28 78 L22 80 M80 88 L98 72 M93 76 L99 78" fill="none" stroke={c2} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="60" cy="92" r="22" fill={m} />
        <circle cx="60" cy="56" r="15" fill={m} />
        <ellipse cx="52" cy="84" rx="6" ry="9" fill="#fff" opacity="0.35" />
        <ellipse cx="54" cy="51" rx="4" ry="5" fill="#fff" opacity="0.4" />
        <rect x="47" y="18" width="26" height="24" rx="2" fill={md} />
        <rect x="47" y="34" width="26" height="4" fill={ac} />
        <rect x="41" y="40" width="38" height="4" rx="2" fill={md} />
        <circle cx="55" cy="54" r="1.8" fill={c3} />
        <circle cx="65" cy="54" r="1.8" fill={c3} />
        <path d="M60 58 L72 61 L60 62 Z" fill="#ff8a3d" />
        <path d="M44 68 Q60 76 76 68 L76 74 Q60 82 44 74 Z M66 75 L72 94 L64 94 L61 77 Z" fill={ac} />
        {[84, 94, 104].map((y) => (
          <circle key={y} cx="60" cy={y} r="1.9" fill={c3} />
        ))}
        {[
          [22, 40, 0],
          [100, 34, 0.8],
          [96, 106, 1.6],
        ].map(([x, y, d]) => (
          <path key={x} d={SPARK} fill={ac} transform={`translate(${x} ${y})`}>
            {anim(<animate attributeName="opacity" values="0.2;1;0.2" dur="2.4s" begin={`${d}s`} repeatCount="indefinite" />)}
          </path>
        ))}
      </>
    ),
    merdeka: (
      <>
        <defs>
          <clipPath id={`c${uid}`}>
            <path d="M38 58 H82 L70 104 H50 Z" />
          </clipPath>
        </defs>
        <rect x="54" y="102" width="12" height="12" fill={md} />
        <path d="M38 58 H82 L70 104 H50 Z" fill={m} />
        <g clipPath={`url(#c${uid})`}>
          <rect x="30" y="68" width="60" height="9" fill={locked ? c2 : "#e8283c"} />
          <rect x="30" y="77" width="60" height="9" fill={locked ? c0 : "#ffffff"} />
        </g>
        <rect x="34" y="52" width="52" height="8" rx="3" fill={m} />
        <path d="M44 62 L48 96" stroke="#fff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
        <g transform="translate(60 54)">
          <g>
            {anim(<animateTransform attributeName="transform" type="scale" values="1 1; 1.05 0.93; 0.96 1.06; 1 1" dur="0.9s" repeatCount="indefinite" />)}
            <g transform="translate(-60 -54)">
              <path d="M60 6 C72 22 84 30 78 44 C74 52 66 54 60 54 C54 54 46 52 42 44 C36 30 50 26 52 14 C56 22 58 24 60 6 Z" fill={ac} />
              <path d="M60 24 C66 32 70 38 67 46 C65 50 62 51 60 51 C58 51 55 50 53 46 C51 40 56 36 58 30 Z" fill={locked ? c0 : "#fff2b0"} />
            </g>
          </g>
        </g>
      </>
    ),
    "kembang-api": (
      <>
        <rect x="57.5" y="90" width="5" height="24" fill={md} />
        <g stroke={ac} strokeWidth="2.4" strokeLinecap="round">
          {anim(<animate attributeName="opacity" values="0.3;1;0.3" dur="1.6s" repeatCount="indefinite" />)}
          {Array.from({ length: 8 }, (_, i) => {
            const a = -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4;
            return <path key={i} d={`M${60 + Math.cos(a) * 30} ${56 + Math.sin(a) * 30} L${60 + Math.cos(a) * 46} ${56 + Math.sin(a) * 46}`} />;
          })}
        </g>
        <path d={`M${STAR} Z`} fill={m} strokeLinejoin="round" />
        <circle cx="60" cy="56" r="9" fill={c0} opacity="0.85" />
        {[
          [18, 24, 0],
          [104, 22, 0.6],
          [104, 92, 1.2],
          [16, 94, 1.8],
        ].map(([x, y, d]) => (
          <path key={`${x}-${y}`} d={SPARK} fill={ac} transform={`translate(${x} ${y})`}>
            {anim(<animate attributeName="opacity" values="0;1;0" dur="2s" begin={`${d}s`} repeatCount="indefinite" />)}
          </path>
        ))}
      </>
    ),
  };

  return (
    <svg viewBox="0 0 120 160" width={size} height={(size * 160) / 120} className={cn("overflow-visible", className)} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c0} />
          <stop offset="0.38" stopColor={c1} />
          <stop offset="0.72" stopColor={c2} />
          <stop offset="1" stopColor={c3} />
        </linearGradient>
        <linearGradient id={`d${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c2} />
          <stop offset="1" stopColor={c3} />
        </linearGradient>
        <filter id={`g${uid}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>
      {!locked && <ellipse cx="60" cy="156" rx="44" ry="4" fill="#000" opacity="0.28" />}
      {tops[vibe]}
      <rect x="44" y="114" width="32" height="10" rx="2" fill={m} />
      <path d="M34 124 H86 L94 144 H26 Z" fill={md} />
      <rect x="40" y="130" width="40" height="7" rx="1.5" fill="#000" opacity="0.2" />
      <rect x="20" y="144" width="80" height="10" rx="3" fill={m} />
      {locked && (
        <g transform="translate(60 134)" fill="none" stroke={c0} strokeWidth="2" strokeLinecap="round">
          <rect x="-6" y="-3" width="12" height="9" rx="2" fill={c0} stroke="none" />
          <path d="M-3.5 -3 V-6 A3.5 3.5 0 0 1 3.5 -6 V-3" />
        </g>
      )}
    </svg>
  );
}
