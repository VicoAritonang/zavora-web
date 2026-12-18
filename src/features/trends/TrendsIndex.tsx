"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { ArrowRight, Heart, Palette, Sparkles, Trophy as TrophyIcon, Upload } from "lucide-react";
import { Countdown } from "@/components/feed/CommunityCards";
import { ButtonLink } from "@/components/ui/Button";
import { Avatar, Eyebrow } from "@/components/ui/primitives";
import { CountUp, Reveal, Stagger, StaggerItem } from "@/components/ui/motion";
import { jams } from "@/lib/data/community";
import { findCreator } from "@/lib/data/creators";
import { MONTHS, byCalendar, leaderboard } from "@/lib/core/trends";
import type { Jam } from "@/lib/core/types";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { AppearancePanel, StatusBadge } from "@/features/jam/JamView";
import { LeaderStrip, useLeaderboard } from "./Leaderboard";
import { TrendStage } from "./Stage";
import { useHydrateTrendPrefs, useTrendPrefs } from "./store";
import { THEMES, TIER_LABEL, skinOf } from "./themes";
import { Trophy } from "./Trophy";
import { Penjelas } from "@/components/poligon/Penjelas";
import { trendsScript } from "./penjelas";

const CALENDAR = byCalendar(jams);

function useSkin(j: Jam) {
  return skinOf(j.vibe, useTrendPrefs((s) => s.skins[j.slug]));
}

function MonthTab({ j, active, onSelect }: { j: Jam; active: boolean; onSelect: () => void }) {
  const skin = useSkin(j);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      className={cn("group relative min-w-[132px] shrink-0 snap-start overflow-hidden rounded-md border px-4 py-3 text-left transition-colors", active ? "border-transparent text-paper" : "border-line bg-surface hover:border-line-strong")}
    >
      {active && <motion.span layoutId="trend-month" className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${skin.bg[1]}, ${skin.bg[0]})` }} transition={{ type: "spring", stiffness: 300, damping: 32 }} />}
      <span className="relative flex items-center justify-between gap-2">
        <span className={cn("text-[11px] font-semibold uppercase tracking-[0.14em]", active ? "text-white/60" : "text-muted")}>{MONTHS[j.month].slice(0, 3)} {j.year}</span>
        <span className="h-2 w-2 rounded-full" style={{ background: j.status === "berlangsung" ? "#5fd3a2" : j.status === "segera" ? "#f2c46d" : skin.accent }} />
      </span>
      <span className="relative mt-1 block font-display text-[1.35rem] italic leading-tight" style={active ? { color: skin.accent } : undefined}>
        {j.theme}
      </span>
      <span className={cn("relative mt-0.5 block text-[11px]", active ? "text-white/60" : "text-faint")}>{j.status === "berlangsung" ? "Sedang berjalan" : j.status === "segera" ? "Segera" : `${j.entries} entri`}</span>
    </button>
  );
}

function Hero({ jam }: { jam: Jam }) {
  const skin = useSkin(jam);
  const intensity = useTrendPrefs((s) => s.intensity);
  const { rows, last } = useLeaderboard(jam);
  const [customize, setCustomize] = useState(false);
  const theme = THEMES[jam.vibe];
  return (
    <TrendStage jam={jam} skin={skin} intensity={intensity} vibeKey={`${jam.slug}-${skin.id}`} className="rounded-xl p-6 sm:p-10">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[12px] font-semibold text-white/60">Trend {MONTHS[jam.month]} {jam.year} · #{jam.number}</span>
        <StatusBadge jam={jam} />
        <button type="button" aria-expanded={customize} onClick={() => setCustomize((v) => !v)} className={cn("ml-auto inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold backdrop-blur transition-colors", customize ? "bg-white text-night" : "bg-white/10 hover:bg-white/20")}>
          <Palette className="h-4 w-4" /> Tampilan
        </button>
      </div>
      <div className="mt-6 grid items-center gap-8 sm:grid-cols-[1fr_auto]">
        <div>
          <h2 className="font-display text-[clamp(3.2rem,9vw,6.5rem)] italic leading-[0.9] tracking-[-0.03em]">
            {Array.from(jam.theme).map((ch, i) => (
              <motion.span key={i} className="inline-block" initial={{ opacity: 0, y: 30, rotate: -6 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.1 + i * 0.035, type: "spring", stiffness: 180, damping: 16 }}>
                {ch === " " ? " " : ch}
              </motion.span>
            ))}
          </h2>
          <motion.p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/75" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>
            {jam.brief}
          </motion.p>
          <div className="mt-6 flex flex-wrap items-end gap-6">
            {jam.status === "berlangsung" || jam.status === "segera" ? (
              <div>
                <p className="eyebrow text-white/50">{jam.status === "segera" ? "Dibuka dalam" : "Sisa waktu"}</p>
                <Countdown hours={jam.endsInHours} compact className="mt-1 block font-display text-[2rem] font-light tracking-tight" />
              </div>
            ) : (
              rows[0] && (
                <div className="flex items-center gap-3">
                  <Avatar handle={rows[0].karya.owner} size={40} />
                  <p className="text-[13px] text-white/60">
                    {theme.trophy} {TIER_LABEL.emas}
                    <br />
                    <b className="text-[15px] text-white">{findCreator(rows[0].karya.owner)?.name}</b> · {rows[0].karya.title}
                  </p>
                </div>
              )
            )}
            {jam.status !== "segera" && (
              <p className="tabular text-[13px] text-white/60">
                <b className="text-xl font-light text-white"><CountUp value={jam.entries} /></b> entri · {jam.crafts} craft
              </p>
            )}
            <ButtonLink href={`/jam/${jam.slug}`} size="lg" className="!bg-[var(--trend-accent)] !text-night sm:ml-auto" trailing={<ArrowRight className="h-4 w-4" />}>
              {jam.status === "berlangsung" ? "Masuk & ikut" : jam.status === "segera" ? "Intip trend ini" : "Lihat pemenang"}
            </ButtonLink>
          </div>
        </div>
        <motion.div className="justify-self-center" initial={{ opacity: 0, y: 50, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.25, type: "spring", stiffness: 120, damping: 12 }}>
          <motion.div animate={{ y: [0, -10, 0], rotate: [-2, 2, -2] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
            <Trophy vibe={jam.vibe} accent={skin.accent} size={138} locked={jam.status === "segera"} title={theme.trophy} />
          </motion.div>
          <p className="mt-1 text-center text-[12px] font-semibold text-white/60">{theme.trophy}</p>
        </motion.div>
      </div>
      {jam.status === "berlangsung" && rows.length > 0 && (
        <div className="mt-8">
          <p className="eyebrow mb-3 flex items-center gap-2 text-white/55">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5fd3a2] [animation:pulse-dot_2s_infinite]" /> Memimpin sekarang
          </p>
          <LeaderStrip rows={rows} last={last} />
        </div>
      )}
      <AnimatePresence>{customize && <AppearancePanel jam={jam} skin={skin} />}</AnimatePresence>
    </TrendStage>
  );
}

const STEPS = [
  { icon: Upload, title: "Ikut & kirim entri", body: "Satu tema sebulan. Semua craft boleh, solo atau bareng Crew." },
  { icon: Heart, title: "Kumpulkan suka & daya tarik", body: "Suka dari kreator lain, ditambah seberapa sering karyamu disimpan, dibagikan, dan dikunjungi." },
  { icon: TrophyIcon, title: "Raih piala bertema", body: "Tiga besar mendapat piala khas bulan itu. Ada juga Pilihan Komunitas & Paling Memikat." },
];

function HowToWin() {
  return (
    <section className="mt-14">
      <Reveal className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="heading-2">Cara menang</h2>
        <p className="text-[14px] text-muted">Transparan, tanpa juri rahasia.</p>
      </Reveal>
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Reveal className="rounded-lg border border-line bg-surface p-5">
          <Penjelas script={trendsScript} eyebrow={null} />
        </Reveal>
        <div className="flex flex-col gap-3">
          <Stagger as="ol" className="space-y-3">
            {STEPS.map((s, i) => (
              <StaggerItem as="li" key={s.title} className="relative flex gap-4 overflow-hidden rounded-lg border border-line bg-surface p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint text-accent-soft-fg">
                  <s.icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold"><span className="tabular mr-1.5 text-faint">{i + 1}.</span>{s.title}</span>
                  <span className="mt-0.5 block text-[13px] text-muted">{s.body}</span>
                </span>
              </StaggerItem>
            ))}
          </Stagger>
          <Reveal className="rounded-lg border border-line bg-surface p-5">
            <p className="text-[13px] font-semibold">Skor klasemen</p>
            <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-sunken">
              <motion.span className="h-full bg-accent" initial={{ width: 0 }} whileInView={{ width: "55%" }} viewport={{ once: true }} transition={{ duration: 1, ease: [0.3, 0, 0, 1] }} />
              <motion.span className="h-full bg-accent/40" initial={{ width: 0 }} whileInView={{ width: "45%" }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.3, ease: [0.3, 0, 0, 1] }} />
            </div>
            <p className="mt-2 flex flex-wrap justify-between gap-2 text-[12px] text-muted">
              <span><b className="text-ink">55% Suka</b> · dibandingkan entri dengan suka terbanyak</span>
              <span><b className="text-ink">45% Daya Tarik</b> · simpan ×4 + bagikan ×6 + kunjungan ÷20</span>
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Cabinet() {
  const joined = useSession((s) => s.jams);
  return (
    <section className="mt-14">
      <Reveal className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="heading-2">Lemari Piala</h2>
        <p className="text-[14px] text-muted">Setiap bulan, piala yang berbeda.</p>
      </Reveal>
      <Stagger className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {CALENDAR.map((j) => (
          <StaggerItem key={j.slug}>
            <CabinetItem j={j} joined={joined.includes(j.slug)} />
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}

function CabinetItem({ j, joined }: { j: Jam; joined: boolean }) {
  const skin = useSkin(j);
  const winner = j.status === "selesai" ? leaderboard(j)[0] : undefined;
  return (
    <Link href={`/jam/${j.slug}`} data-theme="dark" className="group relative flex h-full flex-col items-center overflow-hidden rounded-lg p-4 text-center text-paper" style={{ background: `linear-gradient(180deg, ${skin.bg[1]}, ${skin.bg[0]})` }}>
      <span aria-hidden className="absolute inset-x-6 top-10 h-24 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-70" style={{ background: skin.accent }} />
      <span className="relative transition-transform duration-500 ease-[var(--ease-emphasized)] group-hover:-translate-y-1.5 group-hover:rotate-[-4deg]">
        <Trophy vibe={j.vibe} accent={skin.accent} size={70} locked={j.status === "segera"} />
      </span>
      <p className="relative mt-2 text-[13px] font-semibold">{THEMES[j.vibe].trophy}</p>
      <p className="relative text-[11px] uppercase tracking-[0.12em] text-white/50">{MONTHS[j.month]} {j.year}</p>
      <p className="relative mt-2 text-[11px] text-white/70">
        {winner ? <>Diraih {findCreator(winner.karya.owner)?.name}</> : j.status === "berlangsung" ? "Sedang diperebutkan" : `Terkunci sampai ${MONTHS[j.month]}`}
      </p>
      {joined && j.status !== "segera" && (
        <span className="relative mt-2 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--trend-accent)]" style={{ color: skin.accent }}>
          <Sparkles className="h-3 w-3" /> Lencana peserta
        </span>
      )}
    </Link>
  );
}

export function TrendsIndex() {
  useHydrateTrendPrefs();
  const [slug, setSlug] = useState(jams[0].slug);
  const jam = CALENDAR.find((j) => j.slug === slug)!;
  return (
    <div className="mx-auto max-w-[1100px]">
      <Eyebrow>Trends</Eyebrow>
      <h1 className="mt-3 heading-1">Apa yang bisa kamu buat bulan ini?</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-muted">Satu tema tiap bulan, dengan suasana, tampilan, dan pialanya sendiri. Pemenang ditentukan suka dan daya tarik dari sesama kreator, terbuka untuk semua craft.</p>

      <div role="tablist" aria-label="Pilih Trend" className="-mx-1 mt-8 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
        {CALENDAR.map((j) => (
          <MonthTab key={j.slug} j={j} active={j.slug === slug} onSelect={() => setSlug(j.slug)} />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={slug} className="mt-3" initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.99 }} transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}>
          <Hero jam={jam} />
        </motion.div>
      </AnimatePresence>

      <HowToWin />
      <Cabinet />
    </div>
  );
}
