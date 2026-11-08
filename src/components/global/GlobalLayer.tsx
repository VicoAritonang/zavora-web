"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CheckCircle2, ChevronUp, Pause, Play, SkipForward, X } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { DropDock, RuangDengar, useAudioDragTracking } from "./RuangDengar";
import { SoftGate } from "./SoftGate";
import { JevLoader } from "@/features/jev/JevLoader";
import { findCreator } from "@/lib/data/creators";
import { formatDuration } from "@/lib/core/labels";
import { usePlayer } from "@/lib/stores/player";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

export function GlobalLayer() {
  // Sinkronkan store tema dengan tema yang diterapkan skrip sebelum paint.
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    if (t === "dark" || t === "light") useUI.setState({ theme: t });
  }, []);
  useAudioDragTracking();
  return (
    <MotionConfig reducedMotion="user">
      <MiniPlayer />
      <RuangDengar />
      <DropDock />
      <Toaster />
      <SoftGate />
      <JevLoader />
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
            className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-lg"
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

/** Mini-player global: tetap jalan saat scroll dan pindah halaman. */
function MiniPlayer() {
  const { current, playing, position, toggle, stop, seek, next, queue, panelOpen, setPanel } = usePlayer();
  const pathname = usePathname();
  const hidden = pathname.startsWith("/imersif") || panelOpen;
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
            "glass fixed inset-x-3 bottom-[76px] z-[60] mx-auto max-w-xl overflow-hidden rounded-2xl border border-line shadow-lg lg:bottom-5 lg:left-auto lg:right-24 lg:mx-0 lg:w-[400px]",
          )}
          role="region"
          aria-label="Pemutar audio"
        >
          <div className="flex items-center gap-3 p-2.5 pr-3">
            <Link href={`/k/${current.id}`} className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg">
              <Artwork scene={current.art.scene} seed={current.art.seed} palette={current.palette} ratio={1} fit="cover" className="h-full w-full" grain={false} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/k/${current.id}`} className="block truncate text-sm font-semibold text-ink">
                {current.title}
              </Link>
              <p className="truncate text-xs text-muted">
                {owner?.name} · <span className="tabular">{formatDuration(position)} / {formatDuration(dur)}</span>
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
          <div
            className="relative h-1 cursor-pointer bg-tint"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              seek(((e.clientX - r.left) / r.width) * dur);
            }}
          >
            <div className="h-full bg-accent transition-[width] duration-100" style={{ width: `${(position / dur) * 100}%` }} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
