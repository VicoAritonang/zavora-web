"use client";

import { memo, useEffect, useId, useMemo, useState } from "react";
import { pathOf } from "@/components/poligon/geometry";
import { cn } from "@/lib/utils";
import { buildCrystal, crystalSeed, dayKey, FACETS, readDays, streakFrom } from "./kristal-bentuk";
import { useStudio } from "./store";

export { crystalSeed } from "./kristal-bentuk";

/**
 * Kristal Fokus: satu kristal low-poly tumbuh satu faset demi satu selama
 * sesi fokus (20 faset per sesi, apa pun durasinya). Sesi yang tuntas
 * menjadi satu kristal di Kebun hari ini, dan bentuk tiap kristal unik
 * (benih = tanggal + urutan sesi), jadi kebun setiap hari berbeda.
 */

type Mood = "fokus" | "istirahat" | "selesai";

const fillOf = (light: number, mood: Mood) => {
  if (mood === "istirahat") return `hsl(158 ${48 + light * 10}% ${30 + light * 46}%)`;
  if (mood === "selesai") return `hsl(${262 - light * 14} ${70 + light * 14}% ${36 + light * 46}%)`;
  return `hsl(${258 - light * 12} ${74 + light * 16}% ${34 + light * 48}%)`;
};

export const KristalSvg = memo(function KristalSvg({
  seed,
  progress,
  mood,
  className,
  ghost = true,
  sheen = false,
}: {
  seed: number;
  progress: number;
  mood: Mood;
  className?: string;
  ghost?: boolean;
  sheen?: boolean;
}) {
  const crystal = useMemo(() => buildCrystal(seed), [seed]);
  const clip = useId();
  const lit = Math.round(Math.max(0, Math.min(1, progress)) * FACETS);
  return (
    <svg viewBox="0 0 100 116" className={className} aria-hidden>
      <defs>
        <clipPath id={clip}>
          <path d={pathOf(crystal.outline)} />
        </clipPath>
      </defs>
      {ghost && (
        // kerangka faset: kristal yang belum tumbuh terlihat sebagai sketsa tipis
        <g fill="none" stroke="currentColor" strokeWidth={0.5} strokeLinejoin="round" opacity={0.22}>
          <path d={pathOf(crystal.outline)} fill="currentColor" fillOpacity={0.08} />
          {crystal.facets.map((f, i) => <path key={i} d={pathOf(f.pts)} />)}
        </g>
      )}
      {crystal.facets.map((f, i) => (
        <path
          key={i}
          d={pathOf(f.pts)}
          data-on={f.order < lit ? 1 : 0}
          className="kristal-facet"
          style={{ fill: fillOf(f.light, mood), transitionDelay: `${(f.order % 3) * 40}ms`, stroke: fillOf(f.light, mood), strokeWidth: 0.4, strokeLinejoin: "round" }}
        />
      ))}
      {sheen && (
        <g clipPath={`url(#${clip})`}>
          <rect x="0" y="-10" width="26" height="140" fill="white" opacity="0.28" className="motion-safe:animate-[kristal-sheen_4.5s_ease-in-out_infinite]" />
        </g>
      )}
    </svg>
  );
});

/** Progres kristal yang sedang tumbuh, dari state timer. */
export function useCrystalState() {
  const left = useStudio((s) => s.left);
  const total = useStudio((s) => s.total);
  const phase = useStudio((s) => s.phase);
  const status = useStudio((s) => s.status);
  const mode = useStudio((s) => s.mode);
  const sesi = useStudio((s) => s.sesi);
  const running = status === "jalan" || mode === "bersama";
  const rest = phase === "istirahat" && running;
  // saat istirahat, kristal yang baru tuntas tetap tampil penuh dan berganti warna
  const progress = rest ? 1 : running || status === "jeda" ? 1 - left / total : 0;
  const index = rest ? Math.max(0, sesi - 1) : sesi;
  return { progress, mood: (rest ? "istirahat" : "fokus") as Mood, running, rest, index, sesi };
}

export function KristalFokus({ className }: { className?: string }) {
  const { progress, mood, running, rest, index, sesi } = useCrystalState();
  const [day, setDay] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDay(dayKey());
      setStreak(streakFrom(readDays()));
    }, 0);
    return () => window.clearTimeout(t);
  }, [sesi]);
  const lit = Math.round(progress * FACETS);
  const seed = day ? crystalSeed(day, index) : 1;
  const garden = day ? Array.from({ length: Math.min(sesi, 12) }, (_, i) => crystalSeed(day, i)) : [];

  return (
    <section className={cn("relative flex flex-col overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] p-5", className)} aria-label="Kristal Fokus">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow text-lavender">Kristal Fokus</p>
          <p className="mt-1 text-[13px] text-white/55">
            {rest ? "Sesi tuntas. Kristalnya masuk ke kebun." : running ? `Faset ${lit} dari ${FACETS}. Setiap faset satu langkah fokus.` : "Mulai timer, kristal tumbuh satu faset demi satu."}
          </p>
        </div>
        {streak > 1 && (
          <span className="tabular shrink-0 rounded-full bg-[#f2c46d]/12 px-2.5 py-1 text-[11px] font-semibold text-[#f2c46d]" title="Hari berturut-turut dengan minimal satu sesi tuntas">
            {streak} hari beruntun
          </span>
        )}
      </div>
      <div className="relative mx-auto mt-2 flex h-[190px] w-full items-center justify-center md:h-auto md:min-h-[190px] md:flex-1">
        <span aria-hidden className="absolute h-32 w-32 rounded-full blur-3xl transition-colors duration-1000" style={{ background: rest ? "rgb(95 211 162 / 0.28)" : `rgb(143 107 255 / ${0.12 + progress * 0.3})` }} />
        <div className={cn("relative h-full", running && "motion-safe:animate-[kristal-float_6s_ease-in-out_infinite]")}>
          <KristalSvg seed={seed} progress={progress} mood={mood} sheen={rest} className="h-full w-auto text-white" />
        </div>
      </div>
      <div className="mt-3 border-t border-white/8 pt-3">
        <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">
          <span>Kebun hari ini</span>
          <span className="tabular normal-case tracking-normal">{sesi} kristal</span>
        </p>
        {garden.length ? (
          <ul className="mt-2 flex flex-wrap items-end gap-1">
            {garden.map((s, i) => (
              <li key={s} title={`Sesi ${i + 1}`} className="h-9 w-8">
                <KristalSvg seed={s} progress={1} mood="selesai" ghost={false} className="h-full w-full" />
              </li>
            ))}
            {sesi > 12 && <li className="tabular self-center text-[12px] text-white/50">+{sesi - 12}</li>}
          </ul>
        ) : (
          <p className="mt-2 text-[12px] text-white/35">Belum ada. Kristal pertama hari ini menunggu.</p>
        )}
      </div>
    </section>
  );
}
