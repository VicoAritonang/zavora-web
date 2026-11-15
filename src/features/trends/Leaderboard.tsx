"use client";

import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Crown, Heart, Sparkles } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar } from "@/components/ui/primitives";
import { findCreator } from "@/lib/data/creators";
import { formatCount } from "@/lib/core/labels";
import { awardsOf, leaderboard, type AwardId, type Ranked } from "@/lib/core/trends";
import type { Jam } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { THEMES, TIER_LABEL, type Skin, type Tier } from "./themes";
import { Trophy } from "./Trophy";

const TIERS: Tier[] = ["emas", "perak", "perunggu"];

export const AWARD_LABEL: Record<AwardId, string> = {
  "juara-1": "Juara 1",
  "juara-2": "Juara 2",
  "juara-3": "Juara 3",
  "pilihan-komunitas": "Pilihan Komunitas",
  "paling-memikat": "Paling Memikat",
};

/**
 * Denyut live: suka dari kreator lain berdatangan selama Trend berlangsung.
 * Di produksi ini langganan kanal realtime `trend:<slug>`; di showcase disimulasikan.
 */
function useLiveBumps(jam: Jam, enabled: boolean) {
  const [bumps, setBumps] = useState<Record<string, number>>({});
  const [last, setLast] = useState<{ id: string; n: number; at: number } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const pool = leaderboard(jam).slice(0, 12);
    const t = window.setInterval(() => {
      if (document.hidden || !pool.length) return;
      const k = pool[Math.floor(Math.pow(Math.random(), 1.4) * pool.length)].karya;
      const n = Math.random() < 0.18 ? 12 + Math.floor(Math.random() * 40) : 1 + Math.floor(Math.random() * 4);
      setBumps((b) => ({ ...b, [k.id]: (b[k.id] ?? 0) + n }));
      setLast({ id: k.id, n, at: Date.now() });
    }, 2600);
    return () => window.clearInterval(t);
  }, [jam, enabled]);
  return { bumps, last };
}

/** Klasemen satu Trend, termasuk suka & simpan milik penonton sendiri. */
export function useLeaderboard(jam: Jam) {
  const live = jam.status === "berlangsung";
  const { bumps, last } = useLiveBumps(jam, live);
  const liked = useSession((s) => s.appreciated);
  const saved = useSession((s) => s.rak);
  const rows = useMemo(
    () => leaderboard(jam, (k) => ({ likes: (bumps[k.id] ?? 0) + (liked.includes(k.id) ? 1 : 0), saves: saved.includes(k.id) ? 1 : 0 })),
    [jam, bumps, liked, saved],
  );
  const awards = useMemo(() => (jam.status === "selesai" ? awardsOf(rows) : new Map<string, AwardId[]>()), [jam.status, rows]);
  return { rows, awards, live, last };
}

function LikeButton({ r, small }: { r: Ranked; small?: boolean }) {
  const run = useAuthAction();
  const on = useSession((s) => s.appreciated.includes(r.karya.id));
  const toggle = useSession((s) => s.toggle);
  const owner = findCreator(r.karya.owner)?.name ?? r.karya.owner;
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      aria-pressed={on}
      aria-label={`${on ? "Batal suka" : "Suka"} ${r.karya.title}`}
      onClick={() => run({ type: "apresiasi", karyaId: r.karya.id, to: owner }, () => toggle("appreciated", r.karya.id))}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full border transition-colors", small ? "h-8 w-8" : "h-9 w-9", on ? "border-transparent bg-[var(--trend-accent)] text-night" : "border-white/15 bg-white/5 text-white hover:bg-white/10")}
    >
      <Heart className={cn("h-4 w-4", on && "fill-current")} />
    </motion.button>
  );
}

function ScoreBar({ r }: { r: Ranked }) {
  return (
    <span className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-white/10" aria-hidden>
      <motion.span layout className="h-full bg-[var(--trend-accent)]" style={{ width: `${(r.score / 10) * r.likeShare}%` }} />
      <motion.span layout className="h-full bg-[var(--trend-accent)] opacity-45" style={{ width: `${(r.score / 10) * (1 - r.likeShare)}%` }} />
    </span>
  );
}

function Bump({ last, id }: { last: { id: string; n: number; at: number } | null; id: string }) {
  return (
    <AnimatePresence>
      {last?.id === id && (
        <motion.span
          key={last.at}
          initial={{ opacity: 0, y: 6, scale: 0.8 }}
          animate={{ opacity: 1, y: -14, scale: 1 }}
          exit={{ opacity: 0, y: -26 }}
          transition={{ duration: 0.6 }}
          className="pointer-events-none absolute -top-1 right-12 rounded-full bg-[var(--trend-accent)] px-2 py-0.5 text-[11px] font-bold text-night"
        >
          +{last.n} ♥
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** Podium 3 besar: 2 · 1 · 3, masing-masing dengan pialanya. */
export function Podium({ jam, skin, rows, awards }: { jam: Jam; skin: Skin; rows: Ranked[]; awards?: Map<string, AwardId[]> }) {
  const top = rows.slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const heights = ["h-20", "h-28", "h-14"];
  const done = jam.status === "selesai";
  return (
    <LayoutGroup id={`podium-${jam.slug}`}>
      <ol className="grid grid-cols-3 items-end gap-2 sm:gap-4" aria-label="Tiga besar">
        {order.map((r, i) => {
          const place = r.rank;
          const tier = TIERS[place - 1];
          return (
            <motion.li
              layout
              key={r.karya.id}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 140, damping: 16, delay: [0.15, 0, 0.3][i] }}
              className="flex min-w-0 flex-col items-center text-center"
            >
              <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 3 + i * 0.4, repeat: Infinity, ease: "easeInOut" }}>
                <Trophy vibe={jam.vibe} tier={tier} accent={skin.accent} size={place === 1 ? 74 : 58} title={`${THEMES[jam.vibe].trophy} ${TIER_LABEL[tier]}`} />
              </motion.div>
              <Link href={`/k/${r.karya.id}`} className="group relative mt-2 block w-full max-w-[150px] overflow-hidden rounded-xl border border-white/15 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)]">
                <KaryaArt karya={r.karya} ratio={1} fit="cover" sizes="150px" className="aspect-square w-full transition-transform duration-500 group-hover:scale-105" grain={false} />
                {place === 1 && <Crown className="absolute left-2 top-2 h-5 w-5 text-[#ffd56b] drop-shadow" />}
              </Link>
              <p className="mt-2 w-full truncate text-[13px] font-semibold">{r.karya.title}</p>
              <p className="flex w-full items-center justify-center gap-1.5 truncate text-[11.5px] text-white/60">
                <Avatar handle={r.karya.owner} size={16} /> {findCreator(r.karya.owner)?.name}
              </p>
              {done && awards?.get(r.karya.id)?.filter((a) => !a.startsWith("juara")).map((a) => (
                <span key={a} className="mt-1 rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--trend-accent)]">{AWARD_LABEL[a]}</span>
              ))}
              <div className={cn("mt-2 flex w-full flex-col items-center justify-start rounded-t-xl border-x border-t border-white/10 pt-2", heights[i])} style={{ background: `linear-gradient(180deg, ${skin.accent}33, transparent)` }}>
                <span className="font-display text-3xl font-light leading-none">{place}</span>
                <span className="tabular mt-1 text-[11px] text-white/60">{r.score} poin</span>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </LayoutGroup>
  );
}

/** Peringkat 4 ke bawah; baris mengurut ulang dengan animasi saat skor berubah. */
export function RankList({ jam, rows, last, awards, limit = 10 }: { jam: Jam; rows: Ranked[]; last: { id: string; n: number; at: number } | null; awards?: Map<string, AwardId[]>; limit?: number }) {
  const live = jam.status === "berlangsung";
  return (
    <LayoutGroup id={`list-${jam.slug}`}>
      <ol className="space-y-2" start={4}>
        {rows.slice(3, limit).map((r) => (
          <motion.li layout key={r.karya.id} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="relative flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 pr-3">
            <span className="tabular w-7 shrink-0 text-center font-display text-xl font-light text-white/70">{r.rank}</span>
            <Link href={`/k/${r.karya.id}`} className="h-11 w-11 shrink-0 overflow-hidden rounded-lg">
              <KaryaArt karya={r.karya} ratio={1} fit="cover" sizes="44px" className="h-full w-full" grain={false} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate text-[13.5px] font-semibold">
                <span className="truncate">{r.karya.title}</span>
                {awards?.get(r.karya.id)?.map((a) => (
                  <span key={a} className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--trend-accent)]">{AWARD_LABEL[a]}</span>
                ))}
              </p>
              <p className="tabular truncate text-[11.5px] text-white/55">
                {findCreator(r.karya.owner)?.name} · <Heart className="inline h-3 w-3" /> {formatCount(r.stats.likes)} · <Sparkles className="inline h-3 w-3" /> {formatCount(r.attraction)}
              </p>
              <ScoreBar r={r} />
            </div>
            <span className="tabular w-12 shrink-0 text-right text-[13px] font-semibold">{r.score}</span>
            {live && <LikeButton r={r} small />}
            {live && <Bump last={last} id={r.karya.id} />}
          </motion.li>
        ))}
      </ol>
    </LayoutGroup>
  );
}

/** Pemimpin sementara untuk Trend yang berlangsung, dengan tombol suka. */
export function LeaderStrip({ rows, last }: { rows: Ranked[]; last: { id: string; n: number; at: number } | null }) {
  return (
    <LayoutGroup id="leader-strip">
      <ol className="grid gap-2 sm:grid-cols-3">
        {rows.slice(0, 3).map((r) => (
          <motion.li layout key={r.karya.id} className="relative flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.07] p-2.5 backdrop-blur">
            <span className="font-display text-2xl font-light text-[var(--trend-accent)]">{r.rank}</span>
            <Link href={`/k/${r.karya.id}`} className="h-12 w-12 shrink-0 overflow-hidden rounded-lg">
              <KaryaArt karya={r.karya} ratio={1} fit="cover" sizes="48px" className="h-full w-full" grain={false} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold">{r.karya.title}</p>
              <p className="tabular text-[11.5px] text-white/60">{r.score} poin</p>
              <ScoreBar r={r} />
            </div>
            <LikeButton r={r} small />
            <Bump last={last} id={r.karya.id} />
          </motion.li>
        ))}
      </ol>
    </LayoutGroup>
  );
}
