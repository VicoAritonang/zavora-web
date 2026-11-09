"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

const layer = (tone: "light" | "dark", part: "top" | "bottom") => ({
  src: `/brand/symbol-${tone}-${part}-960.webp`,
  srcSet: `/brand/symbol-${tone}-${part}-160.webp 160w, /brand/symbol-${tone}-${part}-960.webp 960w`,
});

function Part({ part, className }: { part: "top" | "bottom"; className: string }) {
  return (
    <span className={cn("logo-part absolute inset-0", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...layer("light", part)} sizes="(max-width: 640px) 260px, 520px" alt="" width={960} height={960} fetchPriority="high" className="absolute inset-0 h-full w-full dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...layer("dark", part)} sizes="(max-width: 640px) 260px, 520px" alt="" width={960} height={960} fetchPriority="high" className="absolute inset-0 hidden h-full w-full dark:block" />
    </span>
  );
}

/**
 * Logo Hidup: piksel asli logo, dipisah jadi dua bentuk lalu digerakkan.
 * Gerak brand tetap mendekat, bersilangan, mengendap; kursor hanya
 * mencondongkan sedikit. Hanya transform, jadi seluruhnya di compositor.
 */
export function LogoHidup({ glow = "#c9b8ff", energy = 0.3, className }: { glow?: string; energy?: number; className?: string }) {
  const tilt = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let x = 0, y = 0, tx = 0, ty = 0;
    const step = () => {
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      tilt.current?.style.setProperty("transform", `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg)`);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(step);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={cn("relative h-full w-full [perspective:900px]", className)} style={{ "--logo-glow": glow, "--logo-float": `${4 + energy * 10}px` } as CSSProperties} aria-hidden="true">
      <div className="logo-halo absolute inset-[6%] rounded-full" />
      <div ref={tilt} className="logo-stage absolute inset-[18%]">
        <Part part="bottom" className="logo-part-bottom" />
        <Part part="top" className="logo-part-top" />
      </div>
    </div>
  );
}
