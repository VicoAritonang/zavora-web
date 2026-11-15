"use client";

import Link from "next/link";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useState } from "react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { getKarya } from "@/lib/data/karya";
import type { Craft } from "@/lib/core/types";

/**
 * Sambutan hero: halaman tahu jam berapa kamu datang, kata di judul berganti
 * mengikuti craft, dan beberapa karya melayang di sekitar tuts kaca mengikuti
 * kursor. Semua angka/teks punya nilai awal yang sama di server dan klien,
 * lalu diganti setelah hidrasi (tanpa mismatch).
 */

/** Sapaan menurut jam lokal pengunjung. */
export function greetingFor(hour: number) {
  if (hour < 4) return { text: "Masih terjaga, kreator?", icon: "🌙" };
  if (hour < 11) return { text: "Selamat pagi, kreator", icon: "☀️" };
  if (hour < 15) return { text: "Selamat siang, kreator", icon: "🌤️" };
  if (hour < 19) return { text: "Selamat sore, kreator", icon: "🌇" };
  return { text: "Selamat malam, kreator", icon: "🌙" };
}

export function Greeting() {
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setHour(new Date().getHours()), 0);
    return () => window.clearTimeout(t);
  }, []);
  const g = hour == null ? null : greetingFor(hour);
  return (
    <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 py-1.5 pl-2 pr-3.5 text-[13px] font-semibold text-ink backdrop-blur" aria-live="polite">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-tint text-[13px]" aria-hidden>
        {g?.icon ?? "✦"}
      </span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={g?.text ?? "x"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.35 }}>
          {g?.text ?? "Untuk kreator Indonesia"}
        </motion.span>
      </AnimatePresence>
    </p>
  );
}

export const ROLL: { craft: Craft; word: string }[] = [
  { craft: "ilustrasi", word: "ilustrator" },
  { craft: "musik", word: "musisi" },
  { craft: "game", word: "game dev" },
  { craft: "foto", word: "fotografer" },
  { craft: "tulisan", word: "penulis" },
  { craft: "desain", word: "desainer" },
  { craft: "komik", word: "komikus" },
  { craft: "arsitektur", word: "arsitek" },
  { craft: "kriya", word: "perajin" },
  { craft: "film", word: "sineas" },
];

/** Indeks yang maju sendiri; berhenti bila pengguna memilih gerak minimal. */
export function useRolling(length: number, ms = 2400) {
  const [i, setI] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => setI((v) => (v + 1) % length), ms);
    return () => window.clearInterval(t);
  }, [length, ms, reduced]);
  return i;
}

export function RollingWord({ word, color }: { word: string; color: string }) {
  return (
    <p className="mt-5 flex flex-wrap items-baseline gap-x-2 text-[clamp(1.15rem,2.2vw,1.45rem)] font-medium tracking-[-0.015em] text-muted">
      <span>Rumah untuk</span>
      <span className="relative inline-flex h-[1.35em] min-w-[7.5ch] overflow-hidden align-bottom">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={word}
            initial={{ y: "110%", opacity: 0, filter: "blur(4px)" }}
            animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
            exit={{ y: "-110%", opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.55, ease: [0.3, 0, 0, 1] }}
            className="whitespace-nowrap font-display text-[1.12em] italic"
            style={{ color: "var(--text)", textShadow: `0 0 28px ${color}` }}
          >
            {word}
          </motion.span>
        </AnimatePresence>
      </span>
      <span>Indonesia.</span>
    </p>
  );
}

/** Posisi kursor di hero, -1..1, dihaluskan pegas. Dibaca oleh kartu yang melayang. */
export function usePointerField() {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 60, damping: 18, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 60, damping: 18, mass: 0.6 });
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set(((e.clientX - r.left) / r.width) * 2 - 1);
    y.set(((e.clientY - r.top) / r.height) * 2 - 1);
    e.currentTarget.style.setProperty("--hx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--hy", `${e.clientY - r.top}px`);
  };
  const onPointerLeave = () => {
    x.set(0);
    y.set(0);
  };
  return { sx, sy, onPointerMove, onPointerLeave };
}

const FLOATERS = [
  { id: "k-gadis-payung", left: "-4%", top: "6%", w: "24%", depth: 1.4, rot: -9, delay: 0, note: "+12 apresiasi" },
  { id: "f-bromo-kaldera", left: "78%", top: "2%", w: "22%", depth: 0.9, rot: 7, delay: 0.6 },
  { id: "v-senja-jogja", left: "82%", top: "62%", w: "21%", depth: 1.6, rot: -5, delay: 1.1, note: "Trend #47" },
  { id: "l-ikat-macan", left: "-2%", top: "66%", w: "19%", depth: 1.1, rot: 6, delay: 1.6, mobile: false },
] as const;

function Floater({ f, sx, sy }: { f: (typeof FLOATERS)[number]; sx: MotionValue<number>; sy: MotionValue<number> }) {
  const k = getKarya(f.id);
  const x = useTransform(sx, (v) => v * f.depth * -22);
  const y = useTransform(sy, (v) => v * f.depth * -16);
  if (!k) return null;
  return (
    <motion.div
      className={`absolute z-10 ${"mobile" in f && f.mobile === false ? "hidden sm:block" : ""}`}
      style={{ left: f.left, top: f.top, width: f.w, x, y }}
      initial={{ opacity: 0, scale: 0.6, rotate: f.rot * 2 }}
      animate={{ opacity: 1, scale: 1, rotate: f.rot }}
      transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.5 + f.delay * 0.35 }}
    >
      <Link
        href={`/k/${k.id}`}
        aria-label={`Lihat karya ${k.title}`}
        className="group block motion-safe:animate-[float-bob_6s_ease-in-out_infinite]"
        style={{ animationDelay: `${f.delay}s` }}
      >
        <span className="block overflow-hidden rounded-2xl bg-surface p-1 shadow-[0_24px_48px_-20px_rgba(40,20,110,0.55)] ring-1 ring-black/5 transition-transform duration-500 ease-[var(--ease-emphasized)] group-hover:-translate-y-1.5 group-hover:scale-[1.06] dark:ring-white/10">
          <KaryaArt karya={k} ratio={4 / 5} fit="cover" className="aspect-[4/5] w-full rounded-xl" grain={false} />
        </span>
        {"note" in f && f.note && (
          <motion.span
            initial={{ opacity: 0, y: 6, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 1.6 + f.delay * 0.4, type: "spring", stiffness: 260, damping: 16 }}
            className="absolute -bottom-3 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-bg shadow-lg sm:block"
          >
            {f.note}
          </motion.span>
        )}
      </Link>
    </motion.div>
  );
}

export function FloatingKarya({ sx, sy }: { sx: MotionValue<number>; sy: MotionValue<number> }) {
  return (
    <>
      {FLOATERS.map((f) => (
        <Floater key={f.id} f={f} sx={sx} sy={sy} />
      ))}
    </>
  );
}

/** Tuts kaca ikut bergeser sedikit berlawanan dengan kartu, memberi kedalaman. */
export function useStageTilt(sx: MotionValue<number>, sy: MotionValue<number>) {
  const rotateY = useTransform(sx, (v) => v * 6);
  const rotateX = useTransform(sy, (v) => v * -5);
  return { rotateX, rotateY };
}
