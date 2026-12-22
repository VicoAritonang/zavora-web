"use client";

import { useEffect, useRef } from "react";
import type { Langit } from "@/lib/langit/types";
import { cn } from "@/lib/utils";
import { lukisLangit } from "./lukis";

/** Langit sebuah komunitas dalam satu kanvas 2D. Dilukis sekali saat terlihat, bukan tiap frame. */
export function MiniLangit({ langit, className, zoom = 1, cy = 0.5 }: { langit: Langit; className?: string; zoom?: number; cy?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let terlihat = false;
    const lukis = () => {
      const { width: w, height: h } = c.getBoundingClientRect();
      if (!terlihat || !w || !h) return;
      const d = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(w * d);
      c.height = Math.round(h * d);
      const g = c.getContext("2d");
      if (!g) return;
      g.setTransform(d, 0, 0, d, 0, 0);
      lukisLangit(g, langit, w, h, { cx: w / 2, cy: h * cy, skala: (Math.max(w, h) / 2000) * zoom, now: Date.now() });
    };
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || terlihat) return;
      terlihat = true;
      lukis();
    }, { rootMargin: "200px" });
    const ro = new ResizeObserver(lukis);
    io.observe(c);
    ro.observe(c);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, [langit, zoom, cy]);
  return <canvas ref={ref} aria-hidden className={cn("block h-full w-full", className)} />;
}
