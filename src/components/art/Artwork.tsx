"use client";

import type { ArtScene } from "@/lib/core/types";
import { rng } from "@/lib/utils";
import { useId, type ReactNode } from "react";

/**
 * Karya generatif deterministik.
 * Showcase ini tidak memakai gambar stok: setiap "karya" dirender sebagai SVG
 * dari seed + palet kreator, sehingga identik di server & klien, ringan, dan
 * bisa diproses Lensa (peta nilai, siluet) lewat filter SVG.
 *
 * `stage` (0..1) merender versi proses untuk Jejak: sketsa → line art → blok
 * warna → final.
 */

export interface ArtworkProps {
  scene: ArtScene;
  seed: number;
  palette: string[];
  ratio: number;
  stage?: number;
  lens?: "none" | "nilai" | "siluet" | "flip";
  className?: string;
  title?: string;
  grain?: boolean;
  /** "cover" mengisi kontainer (untuk thumbnail galaksi/rak) */
  fit?: "contain" | "cover";
}

const W = 1000;

export function Artwork({
  scene,
  seed,
  palette,
  ratio,
  stage = 1,
  lens = "none",
  className,
  title,
  grain = true,
  fit = "contain",
}: ArtworkProps) {
  const H = Math.round(W / ratio);
  // ID unik per instance: definisi gradien/filter di subtree display:none tidak bisa dirujuk.
  const id = `a${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const p = (i: number) => palette[i % palette.length] ?? "#888";
  const r = rng(seed);
  const body = SCENES[scene]({ W, H, p, r, id });

  const stageFilter =
    stage < 0.3 ? `url(#${id}-sketch)` : stage < 0.6 ? `url(#${id}-line)` : stage < 0.95 ? `url(#${id}-flat)` : undefined;
  const lensFilter = lens === "nilai" ? `url(#${id}-nilai)` : lens === "siluet" ? `url(#${id}-siluet)` : undefined;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio={fit === "cover" ? "xMidYMid slice" : "xMidYMid meet"}
      className={className}
      role="img"
      aria-label={title}
      style={lens === "flip" ? { transform: "scaleX(-1)" } : undefined}
    >
      <defs>
        <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed % 97} result="n" />
          <feColorMatrix in="n" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.09 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <filter id={`${id}-soft`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
        <filter id={`${id}-blur8`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        {/* Jejak: sketsa = tepi samar di atas kertas */}
        <filter id={`${id}-sketch`} colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="1 0.55" />
            <feFuncG type="table" tableValues="1 0.55" />
            <feFuncB type="table" tableValues="1 0.6" />
          </feComponentTransfer>
        </filter>
        <filter id={`${id}-line`} colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.98 0.05" />
            <feFuncG type="table" tableValues="0.97 0.05" />
            <feFuncB type="table" tableValues="0.96 0.1" />
          </feComponentTransfer>
        </filter>
        <filter id={`${id}-flat`} colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0.1 0.35 0.6 0.85 1" />
            <feFuncG type="discrete" tableValues="0.1 0.35 0.6 0.85 1" />
            <feFuncB type="discrete" tableValues="0.1 0.35 0.6 0.85 1" />
          </feComponentTransfer>
          <feColorMatrix type="saturate" values="0.75" />
        </filter>
        {/* Lensa: peta nilai (grayscale + posterize 5 tingkat) dan siluet */}
        <filter id={`${id}-nilai`} colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0.08 0.3 0.52 0.74 0.96" />
            <feFuncG type="discrete" tableValues="0.08 0.3 0.52 0.74 0.96" />
            <feFuncB type="discrete" tableValues="0.08 0.3 0.52 0.74 0.96" />
          </feComponentTransfer>
        </filter>
        <filter id={`${id}-siluet`} colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0.07 0.98" />
            <feFuncG type="discrete" tableValues="0.07 0.98" />
            <feFuncB type="discrete" tableValues="0.1 0.97" />
          </feComponentTransfer>
        </filter>
      </defs>
      <g filter={lensFilter}>
        <g filter={stageFilter}>
          {body}
          {grain && stage >= 0.95 && <rect width={W} height={H} filter={`url(#${id}-grain)`} />}
        </g>
      </g>
    </svg>
  );
}

// ──────────────────────────────────────────────────────────────────

type Ctx = { W: number; H: number; p: (i: number) => string; r: () => number; id: string };
type Scene = (c: Ctx) => ReactNode;

const SCENES: Record<ArtScene, Scene> = {
  "rain-city": ({ W, H, p, r, id }) => {
    const buildings = Array.from({ length: 9 }, (_, i) => {
      const bw = 90 + r() * 120;
      const x = i * 115 - 40 + r() * 30;
      const bh = H * (0.35 + r() * 0.35);
      return { x, bw, bh };
    });
    const drops = Array.from({ length: 160 }, () => ({ x: r() * W * 1.2, y: r() * H, l: 18 + r() * 40 }));
    const lampX = W * 0.68;
    return (
      <>
        <defs>
          <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p(0)} />
            <stop offset="1" stopColor={p(1)} />
          </linearGradient>
          <radialGradient id={`${id}-lamp`}>
            <stop offset="0" stopColor={p(3)} stopOpacity="0.95" />
            <stop offset="0.35" stopColor={p(2)} stopOpacity="0.45" />
            <stop offset="1" stopColor={p(2)} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}-sky)`} />
        {buildings.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={H * 0.72 - b.bh} width={b.bw} height={b.bh} fill={p(0)} opacity={0.75} />
            {Array.from({ length: Math.floor(b.bh / 46) }, (_, j) =>
              Array.from({ length: Math.floor(b.bw / 34) }, (_, k) =>
                r() > 0.62 ? (
                  <rect key={`${j}-${k}`} x={b.x + 10 + k * 34} y={H * 0.72 - b.bh + 16 + j * 46} width={14} height={20} fill={p(2)} opacity={0.35 + r() * 0.5} />
                ) : null,
              ),
            )}
          </g>
        ))}
        <circle cx={lampX} cy={H * 0.36} r={H * 0.32} fill={`url(#${id}-lamp)`} />
        <rect x={lampX - 4} y={H * 0.36} width={8} height={H * 0.36} fill={p(0)} />
        <rect x={0} y={H * 0.72} width={W} height={H * 0.28} fill={p(0)} />
        {/* pantulan genangan */}
        <ellipse cx={lampX} cy={H * 0.86} rx={W * 0.22} ry={H * 0.05} fill={p(2)} opacity={0.35} filter={`url(#${id}-blur8)`} />
        <ellipse cx={W * 0.42} cy={H * 0.9} rx={W * 0.16} ry={H * 0.03} fill={p(4)} opacity={0.3} filter={`url(#${id}-blur8)`} />
        {/* figur dengan payung */}
        <g transform={`translate(${W * 0.42} ${H * 0.52})`}>
          <path d={`M -150 40 Q 0 -110 150 40 Z`} fill={p(4)} />
          <path d={`M -150 40 Q -110 25 -75 40 Q -37 25 0 40 Q 37 25 75 40 Q 110 25 150 40`} fill="none" stroke={p(0)} strokeWidth="5" opacity="0.4" />
          <line x1="0" y1="-50" x2="10" y2="150" stroke={p(0)} strokeWidth="6" />
          <ellipse cx="18" cy="92" rx="30" ry="36" fill={p(3)} />
          <path d="M -25 125 Q 15 105 55 125 L 75 300 Q 15 320 -45 300 Z" fill={p(1)} />
          <path d="M -45 300 Q 15 320 75 300 L 70 330 Q 15 345 -40 330 Z" fill={p(0)} opacity="0.6" />
          <circle cx="6" cy="156" r="14" fill={p(3)} />
        </g>
        {drops.map((d, i) => (
          <line key={i} x1={d.x} y1={d.y} x2={d.x - d.l * 0.35} y2={d.y + d.l} stroke={p(4)} strokeWidth="2" opacity={0.35} strokeLinecap="round" />
        ))}
      </>
    );
  },

  mountains: ({ W, H, p, r, id }) => {
    const ridge = (base: number, amp: number, seed: number) => {
      const pts: string[] = [`M 0 ${H}`];
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const x = (i / n) * W;
        const y = base - Math.sin(i * 0.9 + seed) * amp * 0.5 - r() * amp;
        pts.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      pts.push(`L ${W} ${H} Z`);
      return pts.join(" ");
    };
    return (
      <>
        <defs>
          <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p(0)} />
            <stop offset="0.7" stopColor={p(1)} />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}-sky)`} />
        <circle cx={W * 0.7} cy={H * 0.32} r={H * 0.09} fill="#fff6e6" opacity="0.9" />
        <circle cx={W * 0.7} cy={H * 0.32} r={H * 0.2} fill="#fff6e6" opacity="0.25" filter={`url(#${id}-soft)`} />
        <path d={ridge(H * 0.55, 110, 1)} fill={p(2)} opacity="0.55" />
        <rect y={H * 0.5} width={W} height={H * 0.08} fill="#fff" opacity="0.35" filter={`url(#${id}-soft)`} />
        <path d={ridge(H * 0.68, 90, 2)} fill={p(2)} />
        <path d={ridge(H * 0.8, 70, 3)} fill={p(3)} />
        <rect y={H * 0.74} width={W} height={H * 0.06} fill="#fff" opacity="0.3" filter={`url(#${id}-soft)`} />
        <path d={ridge(H * 0.93, 50, 4)} fill={p(4)} />
        {/* barisan kebun teh */}
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={`M ${-50 + i * 30} ${H} Q ${W * 0.4} ${H * 0.86 + i * 14} ${W + 50} ${H * 0.9 + i * 10}`} stroke={p(3)} strokeWidth="5" fill="none" opacity="0.5" />
        ))}
      </>
    );
  },

  portrait: ({ W, H, p, id }) => (
    <>
      <defs>
        <radialGradient id={`${id}-bg`} cx="0.5" cy="0.4">
          <stop offset="0" stopColor={p(0)} />
          <stop offset="1" stopColor={p(3)} />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-bg)`} />
      <ellipse cx={W / 2} cy={H * 0.95} rx={W * 0.32} ry={H * 0.08} fill="#000" opacity="0.18" filter={`url(#${id}-blur8)`} />
      <path d={`M ${W * 0.22} ${H} Q ${W * 0.24} ${H * 0.62} ${W / 2} ${H * 0.6} Q ${W * 0.76} ${H * 0.62} ${W * 0.78} ${H} Z`} fill={p(1)} />
      <rect x={W * 0.45} y={H * 0.5} width={W * 0.1} height={H * 0.12} fill={p(4)} />
      <ellipse cx={W / 2} cy={H * 0.38} rx={W * 0.17} ry={H * 0.2} fill={p(4)} />
      <path d={`M ${W * 0.33} ${H * 0.36} Q ${W * 0.35} ${H * 0.13} ${W / 2} ${H * 0.15} Q ${W * 0.67} ${H * 0.13} ${W * 0.67} ${H * 0.34} Q ${W * 0.6} ${H * 0.22} ${W * 0.4} ${H * 0.26} Z`} fill={p(3)} />
      <ellipse cx={W * 0.44} cy={H * 0.4} rx={10} ry={6} fill={p(3)} />
      <ellipse cx={W * 0.56} cy={H * 0.4} rx={10} ry={6} fill={p(3)} />
      <path d={`M ${W * 0.46} ${H * 0.49} Q ${W / 2} ${H * 0.51} ${W * 0.54} ${H * 0.49}`} stroke={p(3)} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d={`M ${W * 0.38} ${H * 0.31} Q ${W * 0.62} ${H * 0.2} ${W * 0.7} ${H * 0.3}`} stroke={p(2)} strokeWidth="14" fill="none" opacity="0.6" strokeLinecap="round" />
    </>
  ),

  blobs: ({ W, H, p, r, id }) => (
    <>
      <rect width={W} height={H} fill={p(0)} />
      {Array.from({ length: 6 }, (_, i) => (
        <circle key={i} cx={r() * W} cy={r() * H} r={120 + r() * 220} fill={p(i + 1)} opacity={0.7} filter={`url(#${id}-soft)`} />
      ))}
    </>
  ),

  bauhaus: ({ W, H, p, r }) => {
    const cols = 4;
    const rows = Math.max(3, Math.round((H / W) * cols));
    const cw = W / cols;
    const ch = H / rows;
    return (
      <>
        <rect width={W} height={H} fill={p(0)} />
        {Array.from({ length: rows }, (_, j) =>
          Array.from({ length: cols }, (_, i) => {
            const t = Math.floor(r() * 5);
            const c = p(1 + Math.floor(r() * 4));
            const x = i * cw;
            const y = j * ch;
            const s = Math.min(cw, ch);
            if (t === 0) return <circle key={`${i}${j}`} cx={x + cw / 2} cy={y + ch / 2} r={s * 0.38} fill={c} />;
            if (t === 1) return <path key={`${i}${j}`} d={`M ${x} ${y + ch} A ${cw} ${ch} 0 0 1 ${x + cw} ${y}`} fill={c} transform="" />;
            if (t === 2) return <rect key={`${i}${j}`} x={x + cw * 0.12} y={y + ch * 0.12} width={cw * 0.76} height={ch * 0.76} fill={c} />;
            if (t === 3) return <path key={`${i}${j}`} d={`M ${x} ${y} L ${x + cw} ${y} L ${x} ${y + ch} Z`} fill={c} />;
            return <path key={`${i}${j}`} d={`M ${x} ${y + ch / 2} A ${cw / 2} ${ch / 2} 0 0 1 ${x + cw} ${y + ch / 2} Z`} fill={c} />;
          }),
        )}
        <line x1={0} y1={H * 0.5} x2={W} y2={H * 0.5} stroke={p(4)} strokeWidth="3" opacity="0.4" />
      </>
    );
  },

  sea: ({ W, H, p, r, id }) => (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p(0)} />
          <stop offset="0.55" stopColor={p(1)} />
          <stop offset="0.58" stopColor={p(2)} />
          <stop offset="1" stopColor={p(0)} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx={W * 0.62} cy={H * 0.45} r={H * 0.08} fill={p(3)} />
      <circle cx={W * 0.62} cy={H * 0.45} r={H * 0.2} fill={p(3)} opacity="0.3" filter={`url(#${id}-soft)`} />
      <rect x={W * 0.56} y={H * 0.58} width={W * 0.12} height={H * 0.4} fill={p(3)} opacity="0.18" filter={`url(#${id}-blur8)`} />
      {Array.from({ length: 22 }, (_, i) => {
        const y = H * 0.6 + i * (H * 0.4) / 22;
        const x = r() * W;
        return <line key={i} x1={x} y1={y} x2={x + 60 + r() * 160} y2={y} stroke={p(4)} strokeWidth={2 + i * 0.15} opacity={0.25 + r() * 0.3} strokeLinecap="round" />;
      })}
      <g transform={`translate(${W * 0.28} ${H * 0.6})`}>
        <path d="M -60 0 L 60 0 L 40 22 L -45 22 Z" fill={p(0)} />
        <line x1="0" y1="0" x2="0" y2="-90" stroke={p(0)} strokeWidth="4" />
        <path d="M 2 -86 L 52 -10 L 2 -10 Z" fill={p(4)} opacity="0.85" />
      </g>
    </>
  ),

  botanic: ({ W, H, p, r }) => (
    <>
      <rect width={W} height={H} fill={p(0)} />
      {Array.from({ length: 34 }, (_, i) => {
        const x = r() * W;
        const y = r() * H;
        const s = 60 + r() * 140;
        const a = r() * 360;
        const c = p(1 + (i % 3));
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
            <path d={`M 0 0 Q ${s * 0.5} ${-s * 0.45} ${s} 0 Q ${s * 0.5} ${s * 0.45} 0 0 Z`} fill={c} opacity={0.88} />
            <line x1="0" y1="0" x2={s * 0.92} y2="0" stroke={p(3)} strokeWidth="3" opacity="0.5" />
          </g>
        );
      })}
      {Array.from({ length: 8 }, (_, i) => (
        <circle key={i} cx={r() * W} cy={r() * H} r={8 + r() * 10} fill={p(4)} opacity="0.9" />
      ))}
    </>
  ),

  kawung: ({ W, H, p, r }) => {
    const s = 125;
    const cols = Math.ceil(W / s) + 1;
    const rows = Math.ceil(H / s) + 1;
    return (
      <>
        <rect width={W} height={H} fill={p(0)} />
        {Array.from({ length: rows }, (_, j) =>
          Array.from({ length: cols }, (_, i) => {
            const cx = i * s;
            const cy = j * s;
            return (
              <g key={`${i}-${j}`} transform={`translate(${cx} ${cy})`}>
                {[0, 90, 180, 270].map((a) => (
                  <ellipse key={a} cx="0" cy={-s * 0.27} rx={s * 0.16} ry={s * 0.27} transform={`rotate(${a + 45})`} fill={p(1)} stroke={p(2)} strokeWidth="5" />
                ))}
                <circle r="8" fill={p(3)} />
                {[0, 90, 180, 270].map((a) => (
                  <circle key={`d${a}`} cx={Math.round(Math.cos(((a + 45) * Math.PI) / 180) * s * 30) / 100} cy={Math.round(Math.sin(((a + 45) * Math.PI) / 180) * s * 30) / 100} r="5" fill={p(2)} />
                ))}
              </g>
            );
          }),
        )}
        {/* retakan malam */}
        {Array.from({ length: 26 }, (_, i) => {
          const x = r() * W;
          const y = r() * H;
          return <path key={i} d={`M ${x} ${y} l ${r() * 60 - 30} ${r() * 80} l ${r() * 50 - 25} ${r() * 60}`} stroke={p(4)} strokeWidth="1.6" fill="none" opacity="0.55" />;
        })}
      </>
    );
  },

  street: ({ W, H, p, r, id }) => (
    <>
      <defs>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p(1)} />
          <stop offset="1" stopColor={p(0)} />
        </linearGradient>
        <radialGradient id={`${id}-vig`} cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-wall)`} />
      {/* bidang cahaya sore */}
      <path d={`M ${W * 0.25} 0 L ${W * 0.7} 0 L ${W * 0.95} ${H * 0.62} L ${W * 0.4} ${H * 0.62} Z`} fill={p(2)} opacity="0.75" />
      <path d={`M ${W * 0.33} ${H * 0.05} L ${W * 0.38} ${H * 0.05} L ${W * 0.5} ${H * 0.55} L ${W * 0.45} ${H * 0.55} Z`} fill={p(0)} opacity="0.5" />
      <path d={`M ${W * 0.52} ${H * 0.05} L ${W * 0.57} ${H * 0.05} L ${W * 0.7} ${H * 0.55} L ${W * 0.65} ${H * 0.55} Z`} fill={p(0)} opacity="0.5" />
      <rect y={H * 0.62} width={W} height={H * 0.38} fill={p(0)} />
      <path d={`M 0 ${H * 0.66} L ${W} ${H * 0.64} L ${W} ${H} L 0 ${H} Z`} fill={p(1)} opacity="0.65" />
      {/* pejalan dan bayangan panjang */}
      <g transform={`translate(${W * (0.55 + r() * 0.1)} ${H * 0.66})`}>
        <path d={`M 8 0 L ${-W * 0.42} ${H * 0.2} L ${-W * 0.38} ${H * 0.24} L 30 4 Z`} fill={p(4)} opacity="0.85" />
        <ellipse cx="18" cy={-H * 0.17} rx="17" ry="20" fill={p(4)} />
        <path d={`M 0 ${-H * 0.14} L 38 ${-H * 0.14} L 44 ${-H * 0.03} L 30 0 L 24 ${-H * 0.04} L 14 0 L -4 ${-H * 0.03} Z`} fill={p(4)} />
      </g>
      <rect x={W * 0.06} y={H * 0.12} width={W * 0.08} height={H * 0.5} fill={p(0)} opacity="0.7" />
      <rect width={W} height={H} fill={`url(#${id}-vig)`} />
    </>
  ),

  cat: ({ W, H, p, r }) => (
    <>
      <rect width={W} height={H} fill={p(0)} />
      <rect x={W * 0.12} y={H * 0.1} width={W * 0.76} height={H * 0.62} rx="20" fill={p(2)} />
      <rect x={W * 0.12} y={H * 0.1} width={W * 0.76} height={H * 0.62} rx="20" fill="none" stroke={p(3)} strokeWidth="18" />
      <line x1={W / 2} y1={H * 0.1} x2={W / 2} y2={H * 0.72} stroke={p(3)} strokeWidth="14" />
      <circle cx={W * 0.7} cy={H * 0.26} r={H * 0.07} fill={p(4)} opacity="0.95" />
      {Array.from({ length: 20 }, (_, i) => (
        <circle key={i} cx={W * 0.15 + r() * W * 0.7} cy={H * 0.12 + r() * H * 0.5} r={2 + r() * 3} fill="#fff" opacity={0.6} />
      ))}
      <rect x={W * 0.06} y={H * 0.72} width={W * 0.88} height={H * 0.05} rx="8" fill={p(1)} />
      <g transform={`translate(${W * 0.42} ${H * 0.72})`} fill={p(3)}>
        <ellipse cx="0" cy={-H * 0.12} rx={W * 0.13} ry={H * 0.13} />
        <circle cx={W * 0.02} cy={-H * 0.3} r={W * 0.085} />
        <path d={`M ${-W * 0.05} ${-H * 0.35} L ${-W * 0.035} ${-H * 0.44} L ${W * 0.01} ${-H * 0.37} Z`} />
        <path d={`M ${W * 0.04} ${-H * 0.37} L ${W * 0.08} ${-H * 0.44} L ${W * 0.095} ${-H * 0.34} Z`} />
        <path d={`M ${W * 0.12} ${-H * 0.04} Q ${W * 0.3} ${-H * 0.02} ${W * 0.26} ${-H * 0.2}`} stroke={p(3)} strokeWidth="22" fill="none" strokeLinecap="round" />
      </g>
      <path d={`M ${W * 0.16} ${H * 0.72} Q ${W * 0.14} ${H * 0.55} ${W * 0.2} ${H * 0.5} Q ${W * 0.22} ${H * 0.62} ${W * 0.24} ${H * 0.72} Z`} fill={p(1)} />
      <rect y={H * 0.77} width={W} height={H * 0.23} fill={p(1)} opacity="0.5" />
    </>
  ),

  "dusk-field": ({ W, H, p, r, id }) => (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p(0)} />
          <stop offset="0.45" stopColor={p(1)} />
          <stop offset="0.75" stopColor={p(2)} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx={W * 0.5} cy={H * 0.62} r={W * 0.16} fill={p(3)} />
      <circle cx={W * 0.5} cy={H * 0.62} r={W * 0.3} fill={p(3)} opacity="0.3" filter={`url(#${id}-soft)`} />
      <rect y={H * 0.68} width={W} height={H * 0.32} fill={p(0)} />
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={`M ${W / 2} ${H * 0.68} L ${i * (W / 13) - W * 0.1} ${H}`} stroke={p(1)} strokeWidth="3" opacity="0.4" />
      ))}
      {/* tiang listrik & kabel */}
      {[0.14, 0.82].map((x, i) => (
        <g key={i}>
          <rect x={W * x} y={H * 0.3} width={9} height={H * 0.4} fill={p(0)} />
          <rect x={W * x - 30} y={H * 0.33} width={70} height={7} fill={p(0)} />
        </g>
      ))}
      <path d={`M ${W * 0.14} ${H * 0.34} Q ${W * 0.48} ${H * 0.44} ${W * 0.82} ${H * 0.34}`} stroke={p(0)} strokeWidth="3" fill="none" />
      <path d={`M ${W * 0.14} ${H * 0.36} Q ${W * 0.48} ${H * 0.47} ${W * 0.82} ${H * 0.36}`} stroke={p(0)} strokeWidth="2" fill="none" />
      {Array.from({ length: 7 }, (_, i) => (
        <path key={i} d={`M ${W * (0.3 + r() * 0.4)} ${H * (0.2 + r() * 0.15)} q 10 -8 20 0 q 10 -8 20 0`} stroke={p(0)} strokeWidth="3" fill="none" />
      ))}
      {/* sosok penari bila format panggung */}
      <g transform={`translate(${W * 0.5} ${H * 0.68})`} fill={p(0)}>
        <circle cx="0" cy={-H * 0.22} r={W * 0.035} />
        <path d={`M ${-W * 0.03} ${-H * 0.19} Q 0 ${-H * 0.2} ${W * 0.03} ${-H * 0.19} L ${W * 0.05} ${-H * 0.06} L ${W * 0.08} 0 L ${-W * 0.08} 0 L ${-W * 0.05} ${-H * 0.06} Z`} />
        <path d={`M ${-W * 0.03} ${-H * 0.17} Q ${-W * 0.14} ${-H * 0.22} ${-W * 0.16} ${-H * 0.3}`} stroke={p(0)} strokeWidth="12" fill="none" strokeLinecap="round" />
        <path d={`M ${W * 0.03} ${-H * 0.17} Q ${W * 0.12} ${-H * 0.12} ${W * 0.18} ${-H * 0.16}`} stroke={p(0)} strokeWidth="12" fill="none" strokeLinecap="round" />
      </g>
    </>
  ),

  "night-window": ({ W, H, p, r, id }) => {
    const cols = 5;
    const rows = Math.max(4, Math.round((H / W) * 5));
    const cw = W / cols;
    const ch = (H * 0.9) / rows;
    return (
      <>
        <defs>
          <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p(0)} />
            <stop offset="1" stopColor={p(1)} />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}-sky)`} />
        <circle cx={W * 0.82} cy={H * 0.08} r={30} fill={p(4)} opacity="0.9" />
        {Array.from({ length: rows }, (_, j) =>
          Array.from({ length: cols }, (_, i) => {
            const lit = r() > 0.55;
            const x = i * cw + cw * 0.15;
            const y = H * 0.12 + j * ch + ch * 0.12;
            return (
              <g key={`${i}-${j}`}>
                <rect x={x} y={y} width={cw * 0.7} height={ch * 0.7} rx="6" fill={lit ? p(2) : p(0)} opacity={lit ? 0.9 : 0.6} />
                {lit && r() > 0.6 && (
                  <g fill={p(0)} opacity="0.75">
                    <circle cx={x + cw * 0.35} cy={y + ch * 0.32} r={ch * 0.1} />
                    <rect x={x + cw * 0.22} y={y + ch * 0.42} width={cw * 0.26} height={ch * 0.28} rx="10" />
                  </g>
                )}
                {lit && <rect x={x} y={y + ch * 0.55} width={cw * 0.7} height={ch * 0.15} fill={p(3)} opacity="0.5" />}
              </g>
            );
          }),
        )}
      </>
    );
  },

  pixel: ({ W, H, p, r }) => {
    const gx = 32;
    const gy = Math.round(gx * (H / W));
    const cs = W / gx;
    const cells: ReactNode[] = [];
    const ground = Math.floor(gy * 0.78);
    for (let y = 0; y < gy; y++)
      for (let x = 0; x < gx; x++) {
        let c: string | null = null;
        if (y < ground) c = y < gy * 0.3 ? p(0) : p(0);
        if (y >= ground) c = (x + y) % 2 ? p(1) : p(0);
        // bangunan warung
        const bx0 = Math.floor(gx * 0.25), bx1 = Math.floor(gx * 0.75), by0 = Math.floor(gy * 0.35);
        if (x >= bx0 && x < bx1 && y >= by0 && y < ground) c = p(2);
        if (x >= bx0 - 2 && x < bx1 + 2 && y >= by0 - 3 && y < by0) c = (x + y) % 3 === 0 ? p(4) : p(1);
        if (x >= bx0 + 2 && x < bx0 + 8 && y >= by0 + 3 && y < by0 + 8) c = p(3);
        if (x >= bx1 - 7 && x < bx1 - 3 && y >= by0 + 4 && y < ground) c = p(1);
        if (y === by0 + 2 && x >= bx0 + 9 && x < bx1 - 9) c = p(4);
        if (y < gy * 0.3 && r() > 0.97) c = "#fff";
        if (c) cells.push(<rect key={`${x}-${y}`} x={x * cs} y={y * cs} width={cs + 0.5} height={cs + 0.5} fill={c} />);
      }
    return <g shapeRendering="crispEdges">{cells}</g>;
  },

  house: ({ W, H, p, id }) => (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfe8ec" />
          <stop offset="1" stopColor={p(0)} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx={W * 0.82} cy={H * 0.22} r={H * 0.14} fill={p(4)} opacity="0.35" filter={`url(#${id}-soft)`} />
      <path d={`M 0 ${H * 0.78} Q ${W * 0.4} ${H * 0.68} ${W} ${H * 0.74} L ${W} ${H} L 0 ${H} Z`} fill={p(2)} />
      {/* massa rumah */}
      <rect x={W * 0.2} y={H * 0.42} width={W * 0.56} height={H * 0.32} fill={p(0)} />
      <rect x={W * 0.24} y={H * 0.48} width={W * 0.2} height={H * 0.22} fill={p(3)} opacity="0.85" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={W * 0.48 + i * W * 0.021} y={H * 0.46} width={W * 0.009} height={H * 0.26} fill={p(1)} />
      ))}
      <rect x={W * 0.24} y={H * 0.48} width={W * 0.2} height={H * 0.22} fill="#fff" opacity="0.12" />
      {/* teritisan lebar */}
      <path d={`M ${W * 0.1} ${H * 0.43} L ${W * 0.48} ${H * 0.26} L ${W * 0.86} ${H * 0.43} L ${W * 0.82} ${H * 0.45} L ${W * 0.48} ${H * 0.3} L ${W * 0.14} ${H * 0.45} Z`} fill={p(3)} />
      <path d={`M ${W * 0.14} ${H * 0.45} L ${W * 0.48} ${H * 0.3} L ${W * 0.82} ${H * 0.45} Z`} fill={p(1)} opacity="0.5" />
      <rect x={W * 0.2} y={H * 0.74} width={W * 0.56} height={H * 0.03} fill={p(3)} opacity="0.5" />
      {/* pohon */}
      <circle cx={W * 0.88} cy={H * 0.56} r={H * 0.12} fill={p(2)} />
      <circle cx={W * 0.93} cy={H * 0.62} r={H * 0.09} fill={p(2)} opacity="0.8" />
      <rect x={W * 0.875} y={H * 0.62} width={10} height={H * 0.14} fill={p(3)} />
      <circle cx={W * 0.1} cy={H * 0.66} r={H * 0.08} fill={p(2)} opacity="0.9" />
      {/* sinar matahari sore */}
      <path d={`M ${W} ${H * 0.1} L ${W * 0.44} ${H * 0.7} L ${W * 0.5} ${H * 0.72} Z`} fill={p(4)} opacity="0.12" />
    </>
  ),
};
