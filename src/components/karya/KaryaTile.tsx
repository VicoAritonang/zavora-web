"use client";

import Link from "next/link";
import { memo, useMemo } from "react";
import { Box, Gamepad2, Globe2, Pause, Play } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { KaryaArt } from "@/components/art/KaryaArt";
import { ComicPanel } from "@/components/art/Comic";
import { useDiscover } from "@/components/audio/useDiscover";
import { waveformPeaks } from "@/lib/audio/synth";
import { findCreator } from "@/lib/data/creators";
import { CRAFT_LABEL, formatDuration } from "@/lib/core/labels";
import type { Karya } from "@/lib/core/types";
import { usePlayer, usePlayerClock } from "@/lib/stores/player";
import { cn } from "@/lib/utils";

/** Thumbnail polimorfik untuk grid (Jelajah, profil, landing). Wajah format tetap terbaca. */
export const KaryaTile = memo(function KaryaTile({ karya: k, className, showMeta = true }: { karya: Karya; className?: string; showMeta?: boolean }) {
  const owner = findCreator(k.owner);
  const href = k.format === "dunia" ? `/k/${k.id}` : `/k/${k.id}`;
  return (
    <div className={cn("world-lit group relative", className)}>
      <Link href={href} data-jev={`karya-${k.id}`} className="world-tilt block overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md">
        <div className="world-art transition-transform duration-700 ease-[var(--ease-standard)] group-hover:scale-[1.025]">
          <TileFace karya={k} />
        </div>
      </Link>
      {showMeta && (
        <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <Link href={href} className="block truncate text-[14px] font-semibold text-ink">
              {k.title}
            </Link>
            <Link href={`/@${k.owner}`} className="block truncate text-[12.5px] text-muted hover:text-ink">
              {owner?.name} · {CRAFT_LABEL[k.craft]}
            </Link>
          </div>
          {k.isFirst && <span className="shrink-0 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success">🌱 baru</span>}
        </div>
      )}
    </div>
  );
});

function TileFace({ karya: k }: { karya: Karya }) {
  switch (k.format) {
    case "gelombang":
      return <AudioFace karya={k} />;
    case "halaman":
      return (
        <div className="paper-grain flex aspect-[4/5] flex-col bg-[#fdfcf8] p-5 text-[#12131a] dark:bg-[#15111f] dark:text-paper">
          <p className="eyebrow text-[#71737d]">{k.text?.kind} · {k.text?.readMinutes} mnt baca</p>
          <p className="mt-3 font-display text-[1.45rem] leading-[1.12]">{k.title}</p>
          <p className={cn("mt-3 line-clamp-6 font-display text-[13.5px] leading-relaxed opacity-75", k.text?.kind === "puisi" && "italic")}>{k.text?.body.filter(Boolean).slice(0, 3).join(" ")}</p>
        </div>
      );
    case "repo":
      return (
        <div className="aspect-[4/3] bg-[#0b0817] p-4 font-mono text-[11px] text-white/80">
          <p className="text-white/50">{k.code?.repo}</p>
          <pre className="mt-3 whitespace-pre-wrap leading-relaxed text-lavender/90">{k.code?.snippet.split("\n").slice(0, 4).join("\n")}</pre>
          <div className="mt-3 flex h-1 overflow-hidden rounded">
            {k.code?.languages.map((l, i) => <span key={l.name} style={{ width: `${l.pct}%`, background: ["#c9b8ff", "#5fd3a2", "#f2c46d"][i] }} />)}
          </div>
        </div>
      );
    case "cetak":
      return (
        <div className="bg-deep p-3">
          <div className="border-4 border-white">
            <KaryaArt karya={k} className="block h-auto w-full" />
          </div>
          <p className="tabular mt-2 truncate font-mono text-[10px] text-white/60">{k.photo?.camera} · {k.photo?.aperture} · ISO {k.photo?.iso}</p>
        </div>
      );
    case "buku":
      return (
        <div className="flex aspect-[4/5] items-center justify-center bg-sunken">
          <div className="relative h-[72%] w-[48%] shadow-[8px_12px_24px_-8px_rgba(0,0,0,0.45)] [transform:perspective(600px)_rotateY(-14deg)]">
            {k.id === "b-kos-angker" ? <Artwork scene={k.art.scene} seed={k.art.seed} palette={["#0b0817", "#2f2750", "#f2c46d", "#ef8354", "#c9b8ff"]} ratio={2 / 3} fit="cover" className="h-full w-full" /> : <KaryaArt karya={k} ratio={2 / 3} fit="cover" sizes="160px" className="h-full w-full" />}
            <p className="absolute inset-x-0 top-3 text-center font-display text-[15px] font-black uppercase text-[#f2c46d] drop-shadow-[0_2px_0_#000]">{k.title}</p>
            <span className="absolute -right-2 top-1 h-[calc(100%-8px)] w-2 bg-[repeating-linear-gradient(90deg,#f4f2ee_0_1px,#ddd8cf_1px_2px)]" />
          </div>
        </div>
      );
    case "panel":
      return (
        <div className="grid aspect-[4/3] grid-cols-2 gap-1 bg-white p-2" style={{ containerType: "inline-size" }}>
          {[0, 1, 2, 3].map((i) => <ComicPanel key={i} seed={k.art.seed * 10 + i} ratio={1.2} palette={k.palette} dialog={i === 0} />)}
        </div>
      );
    case "alas":
      return (
        <div className="relative flex aspect-square items-end justify-center bg-[radial-gradient(80%_70%_at_50%_30%,var(--surface),var(--surface-sunken))] pb-6">
          <div className="h-[60%] w-[60%] overflow-hidden rounded-full">
            <Artwork scene="portrait" seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full" />
          </div>
          <span className="absolute bottom-4 h-3 w-[64%] rounded-[50%] bg-ink/10" />
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted"><Box className="h-3 w-3" /> 3D</span>
        </div>
      );
    case "situs":
      return (
        <div className="relative">
          <KaryaArt karya={k} ratio={16 / 10} fit="cover" className="block aspect-[16/10] h-auto w-full" />
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-night/85 px-2 py-0.5 text-[10.5px] font-semibold text-paper">
            {k.craft === "game" ? <Gamepad2 className="h-3 w-3" /> : <Globe2 className="h-3 w-3" />} {k.site?.host}
          </span>
        </div>
      );
    case "cartridge":
      return (
        <div className="relative [clip-path:polygon(16px_0,100%_0,100%_100%,0_100%,0_16px)]">
          <Artwork scene="pixel" seed={k.art.seed} palette={k.palette} ratio={16 / 10} fit="cover" className="block aspect-[16/10] h-auto w-full" />
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-[#7bc8a4] px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase text-[#12131a]"><Gamepad2 className="h-3 w-3" /> Main</span>
        </div>
      );
    case "dunia":
      return (
        <div className="relative">
          <KaryaArt karya={k} ratio={16 / 10} fit="cover" className="block aspect-[16/10] h-auto w-full" />
          <span className="absolute bottom-2 right-2 rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-on-accent">Masuk ▸</span>
        </div>
      );
    case "layar":
      return (
        <div className="bg-black py-[5%]">
          <KaryaArt karya={k} ratio={2.39} fit="cover" className="block aspect-[2.39] h-auto w-full" />
        </div>
      );
    case "panggung":
      return (
        <div className="relative aspect-[4/5] overflow-hidden bg-night">
          <KaryaArt karya={k} ratio={4 / 5} fit="cover" className="h-full w-full" />
          <div className="absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_55%,transparent,rgba(0,0,0,0.8))]" />
        </div>
      );
    case "studi-kasus":
      return (
        <div className="relative">
          <Artwork scene="bauhaus" seed={k.art.seed} palette={k.palette} ratio={4 / 3} className="block h-auto w-full" />
          <span className="absolute bottom-2 left-2 rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold">Studi kasus · +38%</span>
        </div>
      );
    default:
      return <KaryaArt karya={k} className="block h-auto w-full" title={k.title} />;
  }
}

function AudioFace({ karya: k }: { karya: Karya }) {
  const on = usePlayer((s) => s.current?.id === k.id);
  const playing = usePlayer((s) => s.playing);
  const toggle = usePlayer((s) => s.toggle);
  // Hanya tile yang sedang diputar yang ikut bergerak; 40 kolom dibulatkan ke kolom terdekat.
  const prog = usePlayerClock((s) => (on ? Math.floor((s.position / (k.audio?.durationSec ?? 1)) * 40) / 40 : 0));
  const peaks = useMemo(() => waveformPeaks(k.art.seed, 40), [k.art.seed]);
  const seen = useDiscover<HTMLDivElement>(k.id);
  return (
    <div ref={seen} className="relative aspect-square overflow-hidden">
      <KaryaArt karya={k} ratio={1} fit="cover" className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <button
        type="button"
        data-jev={`play-${k.id}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggle(k);
        }}
        aria-label={on && playing ? `Jeda ${k.title}` : `Putar ${k.title}`}
        className="absolute left-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-night shadow-md transition-transform hover:scale-105"
      >
        {on && playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
      </button>
      <div className="absolute inset-x-3 bottom-3">
        <div className="flex h-10 items-center gap-[2px]">
          {peaks.map((p, i) => (
            <span key={i} className={cn("flex-1 rounded-full", i / peaks.length < prog ? "bg-lavender" : "bg-white/55")} style={{ height: `${p * 100}%` }} />
          ))}
        </div>
        <p className="tabular mt-1.5 font-mono text-[10.5px] text-white/80">
          {k.audio?.bpm} BPM · {k.audio?.key} · {formatDuration(k.audio?.durationSec ?? 0)}
        </p>
      </div>
    </div>
  );
}
