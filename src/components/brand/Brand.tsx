import { cn } from "@/lib/utils";

/**
 * Dua bentuk simbol Zavora, diukur langsung dari public/dark_logo.PNG.
 * Bukan elips: ujung kanan atas dan kiri bawah membulat, sisi yang bertemu
 * lurus. Dipakai untuk ikon mikro dan motif satu warna (viewBox 0 0 100 100).
 */
export const SYMBOL_TOP =
  "M73.9 1.4C76.3 1.4 78.8 1.3 81.2 1.7C83.6 2.0 86.3 2.2 88.3 3.5C90.2 4.7 92.1 6.9 92.8 9.1C93.5 11.2 93.1 14.0 92.5 16.3C91.8 18.6 90.3 20.8 88.9 22.7C87.5 24.7 85.7 26.4 83.9 28.1C82.1 29.8 80.1 31.3 78.2 32.8C76.3 34.3 74.4 35.8 72.4 37.2C70.3 38.7 68.3 40.0 66.2 41.3C64.1 42.6 62.1 44.1 60.0 45.2C57.8 46.4 55.5 47.3 53.3 48.4C51.1 49.4 48.9 50.5 46.7 51.6C44.4 52.6 42.2 53.7 40.0 54.7C37.8 55.7 35.6 57.6 33.3 57.8C31.0 58.0 28.6 56.5 26.2 55.8C23.9 55.0 21.6 54.2 19.3 53.2C17.1 52.3 14.7 51.4 12.7 50.0C10.7 48.6 8.6 46.9 7.5 44.9C6.4 42.8 6.0 40.1 6.2 37.8C6.5 35.5 7.8 33.1 9.0 31.0C10.3 29.0 12.1 27.2 13.7 25.4C15.4 23.6 17.3 22.0 19.2 20.4C21.0 18.9 23.0 17.4 25.0 16.0C27.1 14.6 29.2 13.4 31.4 12.2C33.5 11.0 35.7 9.9 38.0 8.9C40.2 8.0 42.5 7.1 44.8 6.3C47.2 5.5 49.5 4.8 51.9 4.2C54.3 3.6 56.7 3.1 59.1 2.7C61.5 2.3 64.0 1.9 66.4 1.7C68.9 1.5 71.4 1.4 73.9 1.4Z";
export const SYMBOL_BOTTOM =
  "M60.6 45.0C62.9 45.0 65.2 46.8 67.4 47.8C69.7 48.8 71.9 50.0 74.0 51.2C76.2 52.4 78.3 53.7 80.3 55.1C82.4 56.4 84.4 57.9 86.2 59.5C88.1 61.2 89.9 62.9 91.3 65.0C92.6 67.0 93.9 69.4 94.2 71.7C94.5 74.0 94.1 76.7 93.2 78.9C92.3 81.1 90.6 83.1 88.8 84.8C87.1 86.5 85.0 87.9 82.9 89.2C80.8 90.5 78.5 91.5 76.2 92.5C74.0 93.5 71.6 94.2 69.2 94.9C66.9 95.6 64.5 96.2 62.0 96.7C59.6 97.2 57.2 97.5 54.7 97.8C52.3 98.2 49.8 98.4 47.4 98.5C44.9 98.7 42.4 98.7 40.0 98.7C37.5 98.7 35.1 98.6 32.6 98.4C30.1 98.2 27.7 98.0 25.2 97.8C22.8 97.5 20.3 97.3 17.9 96.7C15.6 96.0 13.0 95.4 11.0 94.0C9.1 92.6 7.3 90.5 6.5 88.3C5.6 86.2 5.6 83.3 6.1 81.0C6.7 78.7 8.1 76.5 9.5 74.5C11.0 72.6 12.9 70.9 14.8 69.4C16.7 67.8 18.8 66.4 20.9 65.1C23.0 63.8 25.1 62.6 27.3 61.3C29.4 60.1 31.5 58.8 33.7 57.7C35.9 56.6 38.2 55.6 40.4 54.5C42.6 53.4 44.9 52.4 47.1 51.4C49.3 50.3 51.5 49.2 53.8 48.2C56.0 47.1 58.3 45.1 60.6 45.0Z";

const srcSet = (name: string) => `/brand/${name}-160.webp 160w, /brand/${name}-960.webp 960w`;

/** Simbol resmi. Berwarna: piksel dari PNG asli, mengikuti tema terdekat. `mono`: siluet terukur. */
export function ZavoraSymbol({ className, mono, sizes = "96px" }: { className?: string; mono?: boolean; sizes?: string }) {
  if (mono) {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="currentColor">
        <path d={SYMBOL_BOTTOM} opacity={0.72} />
        <path d={SYMBOL_TOP} />
      </svg>
    );
  }
  return (
    <span className={cn("relative inline-block", className)} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/symbol-light-160.webp" srcSet={srcSet("symbol-light")} sizes={sizes} alt="" width={160} height={160} decoding="async" className="absolute inset-0 h-full w-full dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/symbol-dark-160.webp" srcSet={srcSet("symbol-dark")} sizes={sizes} alt="" width={160} height={160} decoding="async" className="absolute inset-0 hidden h-full w-full dark:block" />
    </span>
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
      <span className="world-logo relative h-8 w-8 shrink-0">
        <ZavoraSymbol className="h-full w-full" sizes="64px" />
      </span>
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

/** Ikon Apresiasi: versi mikro dari dua bentuk simbol (plan/06 §9). */
export function CrossIcon({ className, filled }: { className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <g fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="7" strokeLinejoin="round">
        <path d={SYMBOL_BOTTOM} fillOpacity={filled ? 0.55 : 0} />
        <path d={SYMBOL_TOP} fillOpacity={filled ? 1 : 0} />
      </g>
    </svg>
  );
}
