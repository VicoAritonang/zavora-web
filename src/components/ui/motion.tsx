"use client";

import { animate, motion, useInView, useReducedMotion, useScroll, useSpring, type Variants } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { SYMBOL_BOTTOM, SYMBOL_TOP } from "@/components/brand/Brand";
import { formatCount } from "@/lib/core/labels";
import { cn } from "@/lib/utils";

/**
 * Primitif motion bersama (plan/06 §1.7 "Motion yang menjelaskan").
 * Semua hanya bergerak sekali saat elemen masuk layar, dan dimatikan oleh
 * MotionConfig reducedMotion="user" di AppShell.
 */

const EASE = [0.2, 0, 0, 1] as const;

/** Muncul pelan saat masuk layar. */
export function Reveal({ children, className, delay = 0, y = 14 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.55, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

const group: Variants = { show: { transition: { staggerChildren: 0.06 } } };
const item: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: EASE } },
};

/** Grid/daftar yang anaknya muncul berurutan. Pakai bersama `StaggerItem`. */
export function Stagger({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "ul" | "ol" }) {
  const Tag = as === "ul" ? motion.ul : as === "ol" ? motion.ol : motion.div;
  return (
    <Tag className={className} variants={group} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-40px" }}>
      {children}
    </Tag>
  );
}

export function StaggerItem({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "li" }) {
  const Tag = as === "li" ? motion.li : motion.div;
  return (
    <Tag className={className} variants={item}>
      {children}
    </Tag>
  );
}

/**
 * Cahaya lavender yang mengikuti kursor di atas kartu ("gradien adalah cahaya").
 * Posisi ditulis ke CSS variable, jadi tidak ada re-render saat pointer bergerak.
 */
export function Spotlight({ children, className, hue }: { children: ReactNode; className?: string; hue?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  const glow = hue == null ? "var(--orb-b)" : `hsl(${hue} 85% 78% / 0.45)`;
  return (
    <div ref={ref} onPointerMove={onMove} className={cn("group/spot relative isolate", className)} style={{ "--spot": glow } as CSSProperties}>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover/spot:opacity-100"
        style={{ background: "radial-gradient(260px circle at var(--mx, 50%) var(--my, 0%), var(--spot), transparent 70%)" }}
      />
      {children}
    </div>
  );
}

/**
 * Angka yang menghitung naik saat pertama kali terlihat.
 * Angka akhir sudah ada di HTML (SSR, pembaca layar, tes); hitungan hanya
 * dijalankan bila elemen belum terlihat saat dimuat.
 */
export function CountUp({ value, className, format = formatCount }: { value: number; className?: string; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const armed = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    const r = el.getBoundingClientRect();
    const visible = r.top < window.innerHeight && r.bottom > 0;
    if (!visible) {
      armed.current = true;
      setShown(0);
    }
  }, [reduced]);

  useEffect(() => {
    if (!inView || !armed.current) return;
    armed.current = false;
    const c = animate(0, value, { duration: 1.1, ease: [0.3, 0, 0, 1], onUpdate: setShown });
    return () => c.stop();
  }, [inView, value]);

  return (
    <span ref={ref} className={cn("tabular", className)}>
      {format(Math.round(shown))}
    </span>
  );
}

/** Garis progres baca tipis di atas layar untuk halaman detail. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 34, mass: 0.4 });
  return <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-accent" style={{ scaleX }} />;
}

/** Simbol brand yang memancar sekali, mis. saat Apresiasi. */
export function Burst({ fire, className }: { fire: number; className?: string }) {
  const reduced = useReducedMotion();
  if (!fire || reduced) return null;
  return (
    <span key={fire} aria-hidden className={cn("pointer-events-none absolute inset-0 flex items-center justify-center", className)}>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <motion.svg
            key={i}
            viewBox="0 0 100 100"
            className="absolute h-3.5 w-3.5 text-accent"
            fill="currentColor"
            initial={{ x: 0, y: 0, opacity: 0.9, scale: 0.4 }}
            animate={{ x: Math.cos(a) * 64, y: Math.sin(a) * 30, opacity: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.2, 0, 0, 1] }}
          >
            <path d={SYMBOL_TOP} />
            <path d={SYMBOL_BOTTOM} opacity="0.7" />
          </motion.svg>
        );
      })}
    </span>
  );
}
