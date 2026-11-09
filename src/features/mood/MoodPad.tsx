"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef } from "react";
import { moodName } from "@/lib/core/rasa";
import { useJev } from "@/features/jev/store";
import { clamp, cn } from "@/lib/utils";

/**
 * Mood Pad (plan/12 §3.3): jelajah dengan perasaan, tanpa mengetik.
 * x = Dingin ↔ Hangat, y = Tenang ↔ Bergairah. Keyboard: panah.
 * Zavai bisa menggeser titiknya (moodPad.set).
 */
export function MoodPad({
  value,
  onChange,
  onCommit,
  className,
}: {
  value: { x: number; y: number };
  onChange: (v: { x: number; y: number }) => void;
  onCommit?: (v: { x: number; y: number }) => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(value.x);
  const my = useMotionValue(value.y);
  const left = useTransform(mx, (v) => `${(v + 1) * 50}%`);
  const top = useTransform(my, (v) => `${(1 - v) * 50}%`);
  const dragging = useRef(false);
  const jevTarget = useJev((s) => s.moodTarget);

  useEffect(() => {
    if (!dragging.current) {
      mx.set(value.x);
      my.set(value.y);
    }
  }, [value.x, value.y, mx, my]);

  // Zavai menggeser titik dengan animasi
  useEffect(() => {
    if (!jevTarget) return;
    const ax = animate(mx, jevTarget.x, { duration: 1.1, ease: [0.3, 0, 0, 1], onUpdate: (x) => onChange({ x, y: my.get() }) });
    const ay = animate(my, jevTarget.y, {
      duration: 1.1,
      ease: [0.3, 0, 0, 1],
      onUpdate: (y) => onChange({ x: mx.get(), y }),
      onComplete: () => onCommit?.({ x: jevTarget.x, y: jevTarget.y }),
    });
    return () => {
      ax.stop();
      ay.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jevTarget?.n]);

  const fromEvent = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    const y = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1);
    mx.set(x);
    my.set(y);
    onChange({ x, y });
    return { x, y };
  };

  return (
    <div className={cn("select-none", className)}>
      <div
        ref={ref}
        data-jev="mood-pad"
        role="slider"
        tabIndex={0}
        aria-label="Mood Pad: geser untuk menyusun ulang karya berdasarkan rasa"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={Number(value.x.toFixed(2))}
        aria-valuetext={`${moodName(value.x, value.y)} (hangat ${Math.round(value.x * 100)}, energi ${Math.round(value.y * 100)})`}
        className="relative aspect-square w-full cursor-crosshair touch-none overflow-hidden rounded-[var(--radius-xl)] border border-line shadow-[inset_0_0_0_1px_rgb(255_255_255/0.4)]"
        style={{
          background:
            "radial-gradient(120% 120% at 100% 0%, rgba(255,150,90,0.55), transparent 55%), radial-gradient(120% 120% at 0% 0%, rgba(110,80,255,0.55), transparent 55%), radial-gradient(120% 120% at 100% 100%, rgba(242,196,109,0.45), transparent 55%), radial-gradient(120% 120% at 0% 100%, rgba(120,170,220,0.45), transparent 55%), var(--surface)",
        }}
        onPointerDown={(e) => {
          dragging.current = true;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          fromEvent(e);
        }}
        onPointerMove={(e) => dragging.current && fromEvent(e)}
        onPointerUp={(e) => {
          dragging.current = false;
          onCommit?.(fromEvent(e));
        }}
        onKeyDown={(e) => {
          const step = 0.1;
          let { x, y } = value;
          if (e.key === "ArrowLeft") x -= step;
          else if (e.key === "ArrowRight") x += step;
          else if (e.key === "ArrowUp") y += step;
          else if (e.key === "ArrowDown") y -= step;
          else return;
          e.preventDefault();
          const v = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
          onChange(v);
          onCommit?.(v);
        }}
      >
        <div className="paper-grain absolute inset-0 opacity-60" />
        {/* garis grid yang terlihat */}
        <div className="absolute inset-y-0 left-1/2 w-px bg-ink/10" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-ink/10" />
        <span className="eyebrow absolute left-1/2 top-3 -translate-x-1/2 text-ink/55">Bergairah</span>
        <span className="eyebrow absolute bottom-3 left-1/2 -translate-x-1/2 text-ink/55">Tenang</span>
        <span className="eyebrow absolute left-3 top-1/2 -translate-y-1/2 -rotate-90 text-ink/55 [transform-origin:left_center] translate-x-2">Dingin</span>
        <span className="eyebrow absolute right-3 top-1/2 -translate-y-1/2 text-ink/55">Hangat</span>
        <motion.div className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left, top }}>
          <span className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/50 blur-xl" />
          <span className="relative block h-7 w-7 rounded-full border-[3px] border-white bg-accent shadow-[0_6px_20px_rgba(107,53,255,0.55)]" />
        </motion.div>
      </div>
      <p className="mt-3 text-center text-[13px] text-muted">
        Rasa: <b className="text-ink">{moodName(value.x, value.y)}</b>
      </p>
    </div>
  );
}
