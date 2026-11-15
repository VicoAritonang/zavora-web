"use client";

import { motion } from "motion/react";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";
import { MONTHS } from "@/lib/core/trends";
import type { Jam, TrendVibe } from "@/lib/core/types";
import { cn } from "@/lib/utils";
import { THEMES, type Skin } from "./themes";
import { TrendFx } from "./TrendFx";
import { Trophy } from "./Trophy";

/** Variabel warna nuansa untuk anak-anaknya (tombol, aksen, batang skor). */
export const skinVars = (skin: Skin) => ({ "--trend-accent": skin.accent, "--trend-bg-a": skin.bg[0], "--trend-bg-b": skin.bg[1] }) as CSSProperties;

/** Latar bertema + efek partikel. Ganti `vibeKey` untuk memutar ulang aksen pembuka. */
export function TrendStage({ jam, skin, intensity, vibeKey, className, children }: { jam: Jam; skin: Skin; intensity: number; vibeKey?: string; className?: string; children: ReactNode }) {
  return (
    <div
      data-theme="dark"
      className={cn("relative isolate overflow-hidden text-paper transition-[background] duration-700", className)}
      style={{ ...skinVars(skin), background: `radial-gradient(120% 100% at 80% 0%, ${skin.bg[1]}, ${skin.bg[0]} 70%)` }}
    >
      <div aria-hidden className="absolute -right-24 -top-24 -z-10 h-[420px] w-[420px] rounded-full opacity-50 blur-3xl [animation:orb-drift_24s_ease-in-out_infinite]" style={{ background: `radial-gradient(circle, ${skin.accent}66, transparent 65%)` }} />
      <TrendFx kind={THEMES[jam.vibe].fx} colors={skin.fx} intensity={intensity} className="-z-10" />
      {vibeKey && <VibeAccent key={vibeKey} vibe={jam.vibe} accent={skin.accent} />}
      {children}
    </div>
  );
}

/** Aksen sekali jalan saat suasana dipilih: petir, mata di kegelapan, angin, embun beku, bendera, ledakan. */
export function VibeAccent({ vibe, accent }: { vibe: TrendVibe; accent: string }) {
  const base = "pointer-events-none absolute inset-0 -z-[5]";
  switch (vibe) {
    case "hujan":
      return <motion.div aria-hidden className={cn(base, "bg-[#e6eeff]")} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.7, 0, 0.4, 0] }} transition={{ duration: 0.9, delay: 0.25, times: [0, 0.08, 0.3, 0.42, 1] }} />;
    case "seram":
      return (
        <motion.div aria-hidden className={cn(base, "flex items-center justify-center bg-black")} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.8, delay: 1.1 }}>
          <motion.div className="flex gap-10" initial={{ scaleY: 1 }} animate={{ scaleY: [1, 0.08, 1, 1, 0.08, 1] }} transition={{ duration: 1.1, times: [0, 0.12, 0.25, 0.7, 0.8, 1] }}>
            {[0, 1].map((i) => (
              <span key={i} className="h-5 w-9 rounded-[50%]" style={{ background: accent, boxShadow: `0 0 24px 6px ${accent}` }} />
            ))}
          </motion.div>
        </motion.div>
      );
    case "gugur":
      return <motion.div aria-hidden className={cn(base, "w-[60%]")} style={{ background: `linear-gradient(90deg, transparent, ${accent}40, transparent)` }} initial={{ x: "-110%" }} animate={{ x: "260%" }} transition={{ duration: 1.3, ease: [0.3, 0, 0.2, 1] }} />;
    case "salju":
      return <motion.div aria-hidden className={base} style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(230,245,255,0.55) 100%)" }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.35] }} transition={{ duration: 1.8, times: [0, 0.4, 1] }} />;
    case "merdeka":
      return (
        <>
          <motion.div aria-hidden className={cn(base, "bottom-1/2 bg-[#e8283c]")} initial={{ y: 0 }} animate={{ y: "-101%" }} transition={{ duration: 0.9, delay: 0.25, ease: [0.7, 0, 0.2, 1] }} />
          <motion.div aria-hidden className={cn(base, "top-1/2 bg-[#f7f4ee]")} initial={{ y: 0 }} animate={{ y: "101%" }} transition={{ duration: 0.9, delay: 0.25, ease: [0.7, 0, 0.2, 1] }} />
        </>
      );
    case "kembang-api":
      return (
        <div aria-hidden className={cn(base, "flex items-center justify-center")}>
          <motion.span className="h-40 w-40 rounded-full" style={{ background: `radial-gradient(circle, #fff, ${accent} 30%, transparent 70%)` }} initial={{ scale: 0, opacity: 1 }} animate={{ scale: 9, opacity: 0 }} transition={{ duration: 1.1, delay: 0.2, ease: [0.2, 0, 0, 1] }} />
        </div>
      );
  }
}

const WELCOME_MS = 3600;

/**
 * Animasi penyambut. Tidak memblokir: klik atau tombol apa pun langsung
 * menutupnya (dan klik tetap sampai ke halaman di bawahnya).
 */
export function TrendWelcome({ jam, skin, onDone }: { jam: Jam; skin: Skin; onDone: () => void }) {
  const theme = THEMES[jam.vibe];
  useEffect(() => {
    const t = window.setTimeout(onDone, WELCOME_MS);
    const skip = () => onDone();
    window.addEventListener("pointerdown", skip, { capture: true });
    window.addEventListener("keydown", skip);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", skip, { capture: true });
      window.removeEventListener("keydown", skip);
    };
  }, [onDone]);

  return (
    <motion.div
      role="status"
      aria-label={`Selamat datang di Trend ${jam.theme}`}
      className="pointer-events-none fixed inset-0 z-[80]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.55 } }}
    >
      <TrendStage jam={jam} skin={skin} intensity={3} vibeKey="welcome" className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
        <motion.p className="eyebrow text-white/70" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          Trend {MONTHS[jam.month]} {jam.year} · #{jam.number}
        </motion.p>
        <p aria-hidden className="mt-3 font-display text-[clamp(3.4rem,13vw,9rem)] italic leading-[0.9] tracking-[-0.03em]">
          {Array.from(jam.theme).map((ch, i) => (
            <motion.span
              key={i}
              className="inline-block"
              style={{ color: i % 2 ? skin.accent : undefined }}
              initial={{ opacity: 0, y: 46, rotate: -10, filter: "blur(10px)" }}
              animate={{ opacity: 1, y: 0, rotate: 0, filter: "blur(0px)" }}
              transition={{ delay: 0.45 + i * 0.055, type: "spring", stiffness: 160, damping: 14 }}
            >
              {ch === " " ? " " : ch}
            </motion.span>
          ))}
        </p>
        <motion.div initial={{ opacity: 0, y: 60, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.95, type: "spring", stiffness: 120, damping: 12 }} className="mt-6">
          <Trophy vibe={jam.vibe} accent={skin.accent} size={92} />
        </motion.div>
        <motion.p className="mt-5 max-w-md text-[16px] text-white/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.35 }}>
          {theme.welcome}
        </motion.p>
        <motion.span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] origin-left" style={{ background: skin.accent }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: WELCOME_MS / 1000, ease: "linear" }} />
        <button type="button" onClick={onDone} className="pointer-events-auto absolute bottom-6 right-6 inline-flex h-10 items-center gap-1.5 rounded-full bg-white/10 px-4 text-[13px] font-semibold backdrop-blur hover:bg-white/20">
          Lewati <X className="h-4 w-4" />
        </button>
      </TrendStage>
    </motion.div>
  );
}
