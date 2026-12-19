"use client";

import type { ReactNode } from "react";
import { circle, ngon, pathOf, rect, star, type Pt } from "@/components/poligon/geometry";
import { cup, drop, gem, pennant } from "@/components/poligon/shapes";
import { SYMBOL_BOTTOM, SYMBOL_TOP } from "@/components/brand/Brand";
import { bendaById } from "@/features/rumah/benda";
import { cn } from "@/lib/utils";
import { barangById, KELANGKAAN, type Barang } from "./katalog";

/** Bentuk poligon untuk blok Hiasan (kotak 100 × 100). */
export const BENTUK: Record<string, { label: string; poly: () => Pt[] }> = {
  bintang: { label: "Bintang", poly: () => star(5, 50, 52, 46, 20) },
  permata: { label: "Permata", poly: () => gem(50, 50, 90, 80) },
  tetes: { label: "Tetes", poly: () => drop(50, 64, 30) },
  segitiga: { label: "Segitiga", poly: () => ngon(3, 50, 58, 48) },
  lingkaran: { label: "Lingkaran", poly: () => circle(50, 50, 44) },
  segienam: { label: "Segi enam", poly: () => ngon(6, 50, 50, 46) },
  panji: { label: "Panji", poly: () => pennant(10, 16, 82, 66) },
  piala: { label: "Piala", poly: () => cup(50, 50, 80) },
  kilat: { label: "Kilat", poly: () => [[58, 4], [22, 56], [46, 56], [38, 96], [78, 40], [54, 40]] },
  kotak: { label: "Kotak miring", poly: () => rect(18, 18, 64, 64, 10) },
};

export function Bentuk({ id, warna, className }: { id: string; warna: string; className?: string }) {
  const b = BENTUK[id] ?? BENTUK.bintang;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d={pathOf(b.poly())} fill={warna} />
    </svg>
  );
}

/** Stiker toko (kotak 100 × 100). */
export function Stiker({ id, className }: { id: string; className?: string }) {
  let art: ReactNode;
  if (id === "stiker-zavora")
    art = (
      <g transform="translate(14 14) scale(0.72)">
        <path d={SYMBOL_BOTTOM} fill="#c9b8ff" />
        <path d={SYMBOL_TOP} fill="#6b35ff" />
      </g>
    );
  else if (id === "stiker-kucing")
    art = (
      <g>
        <ellipse cx={50} cy={66} rx={36} ry={20} fill="#e8964a" />
        <circle cx={74} cy={56} r={15} fill="#e8964a" />
        <path d="M64 46 l4 -14 l8 10 Z M78 44 l8 -12 l2 14 Z" fill="#e8964a" />
        <path d="M68 56 q3 2 6 0 M78 56 q3 2 6 0" stroke="#5a3417" strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d="M16 70 q-12 -2 -6 -18" stroke="#d98238" strokeWidth={8} fill="none" strokeLinecap="round" />
        <text x={30} y={34} fontSize={16} fill="#8a7cc2" fontWeight={700}>z z</text>
      </g>
    );
  else if (id === "stiker-batik")
    art = (
      <g>
        <path d={pathOf(star(8, 50, 50, 46, 26))} fill="#9b4a1b" />
        <path d={pathOf(star(8, 50, 50, 30, 17))} fill="#f4ead8" />
        <g stroke="#9b4a1b" strokeWidth={3}>
          <path d="M36 36 L64 64 M44 30 L70 56 M30 44 L56 70" />
        </g>
      </g>
    );
  else
    art = (
      <g>
        <defs>
          <linearGradient id="holo" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#ff8fd8" />
            <stop offset="0.35" stopColor="#8fd8ff" />
            <stop offset="0.7" stopColor="#c6ff8f" />
            <stop offset="1" stopColor="#ffd98f" />
          </linearGradient>
        </defs>
        <path d={pathOf(gem(50, 50, 92, 84))} fill="url(#holo)" className="gerak-berdenyut" style={{ transformOrigin: "50% 50%" }} />
        <path d="M30 22 L50 46 L70 22" fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} />
      </g>
    );
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      {art}
    </svg>
  );
}

/** Bingkai avatar dari toko, digambar di atas avatar (kotak 120 × 120, avatar di tengah r=42). */
export function Bingkai({ id, size, children }: { id: string | null; size: number; children: ReactNode }) {
  const b = barangById(id);
  if (!b || b.jenis !== "bingkai") return <>{children}</>;
  const s = size * 1.38;
  let art: ReactNode;
  switch (b.id) {
    case "bingkai-orbit":
      art = (
        <>
          <ellipse cx={60} cy={60} rx={56} ry={56} fill="none" stroke="#c9b8ff" strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="3 5" />
          <g className="bingkai-putar">
            <circle cx={60} cy={4} r={8} fill="#ffd36b" />
            <circle cx={60} cy={4} r={13} fill="#ffd36b" opacity={0.25} />
          </g>
        </>
      );
      break;
    case "bingkai-neon":
      art = <circle cx={60} cy={60} r={49} fill="none" stroke="#ff4fd8" strokeWidth={4} className="bingkai-denyut" style={{ filter: "drop-shadow(0 0 6px #ff4fd8)", transformOrigin: "50% 50%" }} />;
      break;
    case "bingkai-kawung":
      art = (
        <g fill="#e8b84a">
          <circle cx={60} cy={60} r={50} fill="none" stroke="#c99a2e" strokeWidth={5} />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <ellipse key={i} cx={(60 + Math.cos(a) * 50).toFixed(1)} cy={(60 + Math.sin(a) * 50).toFixed(1)} rx={5} ry={8} transform={`rotate(${(i * 30 + 90) % 360} ${(60 + Math.cos(a) * 50).toFixed(1)} ${(60 + Math.sin(a) * 50).toFixed(1)})`} />;
          })}
        </g>
      );
      break;
    case "bingkai-mahkota":
      art = <path d="M30 22 L38 2 L50 16 L60 0 L70 16 L82 2 L90 22 Z" fill="#ffd36b" stroke="#e8a317" strokeWidth={2} transform="rotate(-8 60 12)" />;
      break;
    case "bingkai-monstera":
      art = (
        <g fill="#3f8a4a">
          <ellipse cx={18} cy={84} rx={22} ry={12} transform="rotate(-40 18 84)" />
          <ellipse cx={100} cy={90} rx={20} ry={11} transform="rotate(35 100 90)" fill="#4e9e58" />
          <ellipse cx={96} cy={22} rx={18} ry={10} transform="rotate(-30 96 22)" fill="#4e9e58" />
        </g>
      );
      break;
    default:
      art = (
        <g fill="#e8a317">
          <path d="M14 60 L0 30 L22 44 L6 14 L32 36 L40 10 L44 40 Z" />
          <path d="M106 60 L120 30 L98 44 L114 14 L88 36 L80 10 L76 40 Z" />
          <circle cx={60} cy={60} r={50} fill="none" stroke="#e8a317" strokeWidth={3} />
        </g>
      );
  }
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      {children}
      <svg viewBox="0 0 120 120" className="pointer-events-none absolute" style={{ width: s, height: s, left: (size - s) / 2, top: (size - s) / 2 }} aria-hidden>
        {art}
      </svg>
    </span>
  );
}

/** Pratinjau barang untuk kartu toko dan Etalase. */
export function PratinjauBarang({ barang, className }: { barang: Barang; className?: string }) {
  const tone = `hsl(${barang.hue} 70% 60%)`;
  if (barang.jenis === "bingkai")
    return (
      <span className={cn("flex items-center justify-center", className)}>
        <Bingkai id={barang.id} size={64}>
          <span className="h-16 w-16 rounded-full" style={{ background: `radial-gradient(circle at 30% 30%, hsl(${barang.hue} 80% 85%), hsl(${barang.hue} 50% 45%))` }} />
        </Bingkai>
      </span>
    );
  if (barang.jenis === "efek")
    return (
      <span className={cn("flex items-center justify-center", className)} style={{ ["--p-accent" as string]: tone }}>
        <span className={`efek-${barang.id.replace("efek-", "")} font-display text-[2.4rem] font-semibold`}>Aa</span>
      </span>
    );
  if (barang.jenis === "stiker") return <Stiker id={barang.id} className={cn("p-3", className)} />;
  if (barang.jenis === "benda") {
    const def = bendaById(barang.id);
    if (!def) return null;
    const [w, h] = def.box;
    const pad = 16;
    return (
      <svg viewBox={`${-w / 2 - pad} ${-h - pad} ${w + pad * 2} ${h + pad * 2}`} className={className} aria-hidden>
        {def.gambar({ hue: barang.hue, varian: 0, teks: "", nyala: true })}
      </svg>
    );
  }
  // latar: potongan kecil polanya
  const bg =
    barang.id === "latar-aurora"
      ? `radial-gradient(60% 60% at 30% 30%, hsl(160 80% 60% / .8), transparent), radial-gradient(60% 60% at 80% 70%, hsl(280 80% 65% / .7), transparent), #0b0f1e`
      : barang.id === "latar-hujan"
        ? `repeating-linear-gradient(105deg, transparent 0 10px, hsl(210 60% 70% / .5) 10px 11px, transparent 11px 18px), #1b2433`
        : barang.id === "latar-bintang"
          ? `radial-gradient(#fff 1px, transparent 1.5px) 0 0 / 18px 18px, radial-gradient(80% 60% at 50% 0%, hsl(250 70% 45%), #070b26)`
          : `#f4ead8`;
  return (
    <span className={cn("block overflow-hidden rounded-md", barang.id === "latar-hujan" && "latar-hujan", className)} style={{ background: bg }}>
      {barang.id === "latar-mega" && (
        <svg viewBox="0 0 240 120" className="latar-mega h-full w-full" aria-hidden>
          <g fill="none" stroke="#3b6aa0" strokeWidth={4}>
            <path d="M20 90 q0-40 40-40 q10-30 40-20 q30-20 50 10 q40 0 40 40" />
            <path d="M60 90 q0-12 14-12 q6-10 18-6 q12-6 18 6 q14 0 14 12" />
          </g>
        </svg>
      )}
    </span>
  );
}

export function LabelLangka({ barang, serial }: { barang: Barang; serial?: number }) {
  const k = KELANGKAAN[barang.kelangkaan];
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: k.warna }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: k.warna, boxShadow: `0 0 8px ${k.warna}` }} />
      {k.label}
      {barang.stok != null && <span className="tabular opacity-80">· {serial ? `#${String(serial).padStart(3, "0")}/${barang.stok}` : `edisi ${barang.stok}`}</span>}
      {barang.stok == null && serial ? <span className="tabular opacity-80">· #{serial}</span> : null}
    </span>
  );
}
