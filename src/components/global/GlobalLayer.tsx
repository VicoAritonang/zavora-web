"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CheckCircle2, ChevronUp, Pause, Play, SkipForward, X } from "lucide-react";
import { ArtFilters, KaryaArt } from "@/components/art/KaryaArt";
import { DropDock, RuangDengar, useAudioDragTracking } from "./RuangDengar";
import { SoftGate } from "./SoftGate";
import { AuthSync } from "./AuthSync";
import { ContentShield } from "./ContentShield";
import { Worlds } from "@/components/theme/Worlds";
import { JevLoader } from "@/features/jev/JevLoader";
import { findCreator } from "@/lib/data/creators";
import { formatDuration } from "@/lib/core/labels";
import { usePlayer, usePlayerClock } from "@/lib/stores/player";
import { useUI } from "@/lib/stores/ui";
import { syncThemeColor } from "@/lib/theme/world-transition";
import { cn } from "@/lib/utils";

// Semua isinya bergantung pada pilihan di perangkat: tidak ikut dirender (dan tidak ikut bundel) di server.
const DuniaTrend = dynamic(() => import("@/features/trends/dunia/DuniaTrend"), { ssr: false });

/** Halaman yang punya dunia sendiri, tanpa atmosfer global. */
const IMMERSIVE = ["/imersif", "/galaksi/", "/studio-hours"];
const LINK_PAGE = /^\/(?:@|%40|u\/)[^/]+\/[^/]+\/?$/;

export function GlobalLayer() {
  const pathname = usePathname();
  // Sinkronkan store tema dengan tema yang diterapkan skrip sebelum paint.
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    if (t === "dark" || t === "light") {
      useUI.setState({ theme: t });
      syncThemeColor(t);
    }
    const os = matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem("zavora-theme");
      } catch {}
      if (!saved) useUI.getState().setTheme(e.matches ? "dark" : "light", { persist: false });
    };
    os.addEventListener("change", onChange);
    return () => os.removeEventListener("change", onChange);
  }, []);
  useAudioDragTracking();
  // Halaman tautan mandiri (/@raka/komisi) memakai warna temanya sendiri.
  const immersive = IMMERSIVE.some((p) => pathname.startsWith(p)) || LINK_PAGE.test(pathname);
  const monitor = pathname.startsWith("/studio-hours/monitor");
  return (
    <MotionConfig reducedMotion="user">
      <ArtFilters />
      {!immersive && <Worlds />}
      <DuniaTrend />
      <MiniPlayer />
      <RuangDengar />
      <DropDock />
      <Toaster />
      <SoftGate />
      <AuthSync />
      <ContentShield />
      {!monitor && <JevLoader />}
    </MotionConfig>
  );
}

function Toaster() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismiss);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[90] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="pointer-events-auto flex max-w-md items-start gap-3 rounded-md border border-line bg-surface px-4 py-3 shadow-lg"
          >
            {t.tone === "success" && <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-success" />}
            <div className="min-w-0 text-sm">
              <p className="font-semibold text-ink">{t.title}</p>
              {t.body && <p className="mt-0.5 text-muted">{t.body}</p>}
              {t.action && (
                <Link href={t.action.href} className="mt-1 inline-block font-semibold text-accent">
                  {t.action.label} →
                </Link>
              )}
            </div>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Tutup notifikasi" className="-mr-1 ml-1 text-faint hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function MiniTime({ dur }: { dur: number }) {
  const sec = usePlayerClock((s) => Math.floor(s.position));
  return <span className="tabular">{formatDuration(sec)} / {formatDuration(dur)}</span>;
}

function MiniProgress({ dur }: { dur: number }) {
  const position = usePlayerClock((s) => s.position);
  const seek = usePlayer((s) => s.seek);
  return (
    <div
      className="relative h-1 cursor-pointer bg-tint"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        seek(((e.clientX - r.left) / r.width) * dur);
      }}
    >
      <div className="h-full origin-left bg-accent transition-transform duration-[250ms] ease-linear" style={{ transform: `scaleX(${Math.min(1, position / dur)})` }} />
    </div>
  );
}

/** Mini-player global: tetap jalan saat scroll dan pindah halaman. */
function MiniPlayer() {
  const { current, playing, toggle, stop, next, queue, panelOpen, setPanel } = usePlayer();
  const pathname = usePathname();
  const hidden = pathname.startsWith("/imersif") || pathname.startsWith("/studio-hours/monitor") || panelOpen;
  const dur = current?.audio?.durationSec ?? 1;
  const owner = current ? findCreator(current.owner) : null;

  return (
    <AnimatePresence>
      {current && !hidden && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className={cn(
            "glass fixed inset-x-3 bottom-[76px] z-[60] mx-auto max-w-xl overflow-hidden rounded-md border border-line shadow-lg lg:bottom-5 lg:left-auto lg:right-24 lg:mx-0 lg:w-[400px]",
          )}
          role="region"
          aria-label="Pemutar audio"
        >
          <div className="flex items-center gap-3 p-2.5 pr-3">
            <Link href={`/k/${current.id}`} className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg">
              <KaryaArt karya={current} ratio={1} fit="cover" className="h-full w-full" grain={false} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/k/${current.id}`} className="block truncate text-sm font-semibold text-ink">
                {current.title}
              </Link>
              <p className="truncate text-xs text-muted">
                {owner?.name} · <MiniTime dur={dur} />
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggle()}
              aria-label={playing ? "Jeda" : "Putar"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent text-on-accent transition-transform active:scale-95"
            >
              {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
            </button>
            {queue.length > 0 && (
              <button type="button" onClick={next} aria-label={`Lagu berikutnya, ${queue.length} di antrean`} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink">
                <SkipForward className="h-4 w-4 fill-current" />
              </button>
            )}
            <button type="button" onClick={() => setPanel(true)} aria-label="Buka Ruang Dengar" title="Ruang Dengar" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink">
              <ChevronUp className="h-[18px] w-[18px]" />
            </button>
            <button type="button" onClick={stop} aria-label="Tutup pemutar" className="text-faint hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
          <MiniProgress dur={dur} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
