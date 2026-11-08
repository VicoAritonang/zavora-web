"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Simbol Zavora: dua elips, satu kemiringan, satu titik silang.
 * Tidak pernah direkolor, dirotasi, atau di-outline (Brand Guidelines §02).
 */
export function ZavoraSymbol({ className, mono }: { className?: string; mono?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}t`} x1="0.1" y1="0.9" x2="0.9" y2="0.1">
          <stop offset="0" stopColor="#4a1fd6" />
          <stop offset="0.5" stopColor="#7c4dff" />
          <stop offset="1" stopColor="#f4efff" />
        </linearGradient>
        <linearGradient id={`${uid}b`} x1="0.1" y1="0.9" x2="0.9" y2="0.1">
          <stop offset="0" stopColor="#f4efff" />
          <stop offset="0.5" stopColor="#9a75ff" />
          <stop offset="1" stopColor="#4a1fd6" />
        </linearGradient>
      </defs>
      <g transform="rotate(-27 50 50)">
        <ellipse cx="52" cy="38" rx="33" ry="15.5" fill={mono ? "currentColor" : `url(#${uid}b)`} opacity={mono ? 0.85 : 1} />
        <ellipse cx="48" cy="62" rx="33" ry="15.5" fill={mono ? "currentColor" : `url(#${uid}t)`} opacity={mono ? 0.85 : 0.96} />
      </g>
    </svg>
  );
}

/** Wordmark ZAVORA: kapital, A berbentuk V terbalik tanpa palang. Tidak pernah diketik ulang. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox="-1.5 -1.5 147 23" className={className} role="img" aria-label="Zavora">
      <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M0 0 H15 L0 20 H15" />
        <path d="M24 20 L32 0 L40 20" />
        <path d="M49 0 L57 20 L65 0" />
        <circle cx="84" cy="10" r="10" />
        <path d="M103 20 V0 H110 A5.5 5.5 0 0 1 110 11 H103 M109 11 L117 20" />
        <path d="M126 20 L134 0 L142 20" />
      </g>
    </svg>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-ink", className)}>
      <ZavoraSymbol className="h-7 w-7 drop-shadow-[0_2px_8px_rgba(107,53,255,0.35)]" />
      {!compact && <Wordmark className="h-[13px] w-auto" />}
    </span>
  );
}

/** Orb cahaya: gradien sebagai cahaya, bukan dekorasi (Quiet Precision §03). */
export function LightOrb({
  className,
  tone = "a",
  style,
}: {
  className?: string;
  tone?: "a" | "b";
  style?: React.CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute rounded-full blur-[90px] motion-safe:animate-[orb-drift_24s_ease-in-out_infinite]", className)}
      style={{ background: `radial-gradient(circle, var(--orb-${tone}) 0%, transparent 68%)`, ...style }}
    />
  );
}

/** Ikon Apresiasi: versi mikro dua elips bersilangan (plan/06 §9). */
export function CrossIcon({ className, filled }: { className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g transform="rotate(-27 12 12)" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6">
        <ellipse cx="12.6" cy="8.6" rx="8" ry="3.9" fillOpacity={filled ? 0.55 : 0} />
        <ellipse cx="11.4" cy="15.4" rx="8" ry="3.9" fillOpacity={filled ? 1 : 0} />
      </g>
    </svg>
  );
}
