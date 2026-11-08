"use client";

import { useId, useMemo, useState } from "react";
import { waveformPeaks } from "@/lib/audio/synth";
import { formatDuration } from "@/lib/core/labels";
import type { Comment, Karya } from "@/lib/core/types";
import { usePlayer } from "@/lib/stores/player";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/primitives";

/**
 * Waveform sebagai panggung (plan/15 §3.4). Tap untuk loncat, titik =
 * komentar bertimestamp. Progres mengisi dengan aksen; hanya satu audio aktif.
 */
export function Waveform({
  karya,
  bars = 96,
  height = 64,
  className,
  showComments = true,
  tone = "default",
}: {
  karya: Karya;
  bars?: number;
  height?: number;
  className?: string;
  showComments?: boolean;
  tone?: "default" | "light";
}) {
  const peaks = useMemo(() => waveformPeaks(karya.art.seed, bars), [karya.art.seed, bars]);
  const current = usePlayer((s) => s.current);
  const position = usePlayer((s) => s.position);
  const playing = usePlayer((s) => s.playing);
  const play = usePlayer((s) => s.play);
  const seek = usePlayer((s) => s.seek);
  const [hover, setHover] = useState<number | null>(null);
  const clipId = `wf${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [openComment, setOpenComment] = useState<Comment | null>(null);
  const dur = karya.audio?.durationSec ?? 1;
  const active = current?.id === karya.id;
  const progress = active ? Math.min(1, position / dur) : 0;
  const timed = karya.comments.filter((c) => c.atMs != null);

  const jump = (frac: number) => {
    const sec = Math.max(0, Math.min(dur - 0.5, frac * dur));
    if (active) seek(sec);
    else play(karya, sec);
  };

  const gap = 2;
  const bw = Math.round((1000 / bars - gap) * 100) / 100;
  const r2 = (n: number) => Math.round(n * 100) / 100;

  return (
    <div className={cn("relative select-none", className)}>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Posisi lagu ${karya.title}`}
        aria-valuemin={0}
        aria-valuemax={Math.round(dur)}
        aria-valuenow={Math.round(progress * dur)}
        aria-valuetext={formatDuration(progress * dur)}
        className="group relative cursor-pointer rounded-md"
        style={{ height }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setHover((e.clientX - r.left) / r.width);
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          jump((e.clientX - r.left) / r.width);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") jump(progress + 5 / dur);
          if (e.key === "ArrowLeft") jump(progress - 5 / dur);
        }}
      >
        <svg viewBox={`0 0 1000 100`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <defs>
            <clipPath id={clipId}>
              <rect x="0" y="0" width={progress * 1000} height="100" />
            </clipPath>
          </defs>
          <g fill={tone === "light" ? "rgb(255 255 255 / 0.35)" : "var(--border-strong)"}>
            {peaks.map((p, i) => (
              <rect key={i} x={r2(i * (bw + gap))} y={r2(50 - p * 48)} width={bw} height={r2(p * 96)} rx={r2(bw / 2)} />
            ))}
          </g>
          <g fill={tone === "light" ? "#fff" : "var(--accent)"} clipPath={`url(#${clipId})`}>
            {peaks.map((p, i) => (
              <rect key={i} x={r2(i * (bw + gap))} y={r2(50 - p * 48)} width={bw} height={r2(p * 96)} rx={r2(bw / 2)} />
            ))}
          </g>
        </svg>
        {hover != null && (
          <>
            <div className="pointer-events-none absolute inset-y-0 w-px bg-accent/60" style={{ left: `${hover * 100}%` }} />
            <span
              className="tabular pointer-events-none absolute -top-6 -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-[10.5px] font-semibold text-bg"
              style={{ left: `${hover * 100}%` }}
            >
              {formatDuration(hover * dur)}
            </span>
          </>
        )}
        {active && playing && (
          <div
            className="pointer-events-none absolute inset-y-[-4px] w-[2px] rounded-full bg-accent shadow-[0_0_12px_var(--accent)]"
            style={{ left: `${progress * 100}%` }}
          />
        )}
      </div>
      {showComments && timed.length > 0 && (
        <div className="relative mt-1.5 h-6">
          {timed.map((c, i) => (
            <button
              key={i}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenComment(openComment === c ? null : c);
                jump((c.atMs ?? 0) / 1000 / dur);
              }}
              className="absolute top-0 -translate-x-1/2 rounded-full transition-transform hover:scale-110"
              style={{ left: `${((c.atMs ?? 0) / 1000 / dur) * 100}%` }}
              aria-label={`Komentar di ${formatDuration((c.atMs ?? 0) / 1000)}`}
            >
              <Avatar handle={c.author} size={20} ring />
            </button>
          ))}
          {openComment && (
            <div
              className="absolute top-7 z-10 w-60 -translate-x-1/2 rounded-xl border border-line bg-surface p-3 text-[13px] shadow-md"
              style={{ left: `clamp(120px, ${((openComment.atMs ?? 0) / 1000 / dur) * 100}%, calc(100% - 120px))` }}
            >
              <p className="tabular text-[11px] font-semibold text-accent">{formatDuration((openComment.atMs ?? 0) / 1000)}</p>
              <p className="mt-1 text-ink">{openComment.body}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
