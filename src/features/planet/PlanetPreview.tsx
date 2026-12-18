import type { CSSProperties } from "react";
import type { PlanetLook } from "@/lib/galaksi/types";
import { cn } from "@/lib/utils";

/**
 * Planet dalam CSS: dipakai editor planet, kartu galaksi, dan padanan 2D
 * (tanpa WebGL). Warna dan cincinnya sama dengan planet 3D.
 */

const SURFACE: Record<PlanetLook["style"], (c: PlanetLook["colors"]) => string> = {
  0: ([a, b, c]) => `radial-gradient(circle at 32% 28%, ${c} 0%, ${b} 38%, ${a} 78%)`,
  1: ([a, b, c]) => `radial-gradient(circle at 70% 70%, ${b}cc 0 6%, transparent 7%), radial-gradient(circle at 58% 76%, ${c} 0 3%, transparent 4%), radial-gradient(circle at 34% 30%, ${b} 0%, ${a} 70%)`,
  2: ([a, b, c]) => `radial-gradient(circle at 30% 30%, ${c}aa 0%, transparent 35%), repeating-radial-gradient(circle at 60% 60%, ${b} 0 6%, ${a} 7% 12%)`,
  3: ([a, b, c]) => `repeating-linear-gradient(170deg, ${a} 0 12%, ${b} 12% 22%, ${c} 22% 30%)`,
  4: ([a, b, c]) => `radial-gradient(circle at 36% 30%, #ffffff 0%, ${b} 30%, ${a} 80%), conic-gradient(from 40deg, transparent 0 20%, ${c}55 22% 24%, transparent 26%)`,
  5: ([a, b, c]) => `conic-gradient(from 200deg at 55% 55%, ${a}, ${b}, ${a}, ${c}66, ${a})`,
};

export function PlanetPreview({ look, size = 96, className }: { look: PlanetLook; size?: number; className?: string }) {
  const ring = look.ring !== "none";
  return (
    <span aria-hidden className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size * (ring ? 1.6 : 1.15), height: size * 1.15 }}>
      <span
        className="relative block rounded-full"
        style={{ width: size, height: size, background: SURFACE[look.style](look.colors), boxShadow: `0 0 ${size * 0.35}px ${look.atmo}88, inset -${size * 0.14}px -${size * 0.1}px ${size * 0.25}px rgba(0,0,0,0.55)` } as CSSProperties}
      />
      {ring && (
        <span
          className="pointer-events-none absolute left-1/2 top-1/2 block rounded-[50%]"
          style={{
            width: size * 1.55,
            height: size * 0.42,
            transform: "translate(-50%,-50%) rotate(-14deg)",
            border: `${Math.max(2, size * 0.05)}px solid ${look.ring === "listrik" ? look.atmo : look.colors[2]}`,
            opacity: look.ring === "debu" ? 0.55 : 0.8,
            boxShadow: look.ring === "listrik" ? `0 0 ${size * 0.12}px ${look.atmo}` : undefined,
            // sisi belakang cincin tertutup planet
            clipPath: "polygon(0 50%, 100% 50%, 100% 100%, 0 100%)",
          }}
        />
      )}
    </span>
  );
}
