"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, BookOpen, Gamepad2, Globe2, Maximize2, Pause, Play, RotateCcw, Sun } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { KaryaArt } from "@/components/art/KaryaArt";
import { ComicPanel } from "@/components/art/Comic";
import { Waveform } from "@/components/audio/Waveform";
import { useDiscover } from "@/components/audio/useDiscover";
import { findCreator } from "@/lib/data/creators";
import { karyaBy } from "@/lib/data/karya";
import { formatDuration } from "@/lib/core/labels";
import type { Karya } from "@/lib/core/types";
import { usePlayer } from "@/lib/stores/player";
import { cn } from "@/lib/utils";
import { WebGLGate } from "@/components/three/WebGLGate";
import { readProgress } from "@/features/buku/progress";
import { FLOORPLAN_VIEWBOX, manifest } from "@/features/dunia/manifest";
import { CheckoutAfter, CheckoutBefore } from "./CaseMock";

const ObjectViewer = dynamic(() => import("@/features/three/ObjectViewer"), { ssr: false, loading: () => <div className="skeleton h-full w-full rounded-xl" /> });
const DuniaMini = dynamic(() => import("@/features/dunia/DuniaMini"), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });
const MiniGame = dynamic(() => import("@/features/sandbox/MiniGame"), { ssr: false });

export interface StageProps {
  karya: Karya;
  active: boolean;
  /** halaman detail: boleh memuat aset berat seperti model 3D */
  live?: boolean;
}

const art = (k: Karya, extra?: Partial<React.ComponentProps<typeof KaryaArt>>) => (
  <KaryaArt karya={k} title={k.title} className="block h-auto w-full" {...extra} />
);

/** Benar bila kartu tetap aktif sebentar. Yang berat baru dipasang saat orang berhenti, bukan saat melintas. */
function useDwell(active: boolean, ms = 800) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => setOn(true), ms);
    return () => {
      window.clearTimeout(t);
      setOn(false);
    };
  }, [active, ms]);
  return on;
}

// ── 3.1 Kanvas ──────────────────────────────────────────────────────
export function KanvasStage({ karya: k, active }: StageProps) {
  const [lens, setLens] = useState(false);
  return (
    <div className="rounded-md bg-sunken p-2.5 sm:p-3">
      <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="group relative block overflow-hidden rounded-[6px] shadow-[0_1px_0_rgba(0,0,0,0.04),0_10px_30px_-12px_rgba(18,19,26,0.35)]">
        <div className={cn("transition-[filter,transform] duration-700 ease-[var(--ease-emphasized)]", active ? "blur-0" : "blur-[0.5px]")}>
          {art(k, { lens: lens ? "nilai" : "none" })}
        </div>
      </Link>
      <div className="mt-2.5 flex items-center justify-between px-0.5">
        <div className="flex items-center gap-1.5" aria-label="Palet warna">
          {k.palette.slice(0, 5).map((c) => (
            <span key={c} className="h-3.5 w-3.5 rounded-full ring-1 ring-black/5" style={{ background: c }} title={c} />
          ))}
        </div>
        <button
          type="button"
          onPointerEnter={() => setLens(true)}
          onPointerLeave={() => setLens(false)}
          onFocus={() => setLens(true)}
          onBlur={() => setLens(false)}
          onClick={() => setLens((l) => !l)}
          className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold transition-colors", lens ? "bg-ink text-bg" : "text-muted hover:bg-surface hover:text-ink")}
          aria-pressed={lens}
        >
          <span aria-hidden>◐</span> Lensa · peta nilai
        </button>
      </div>
    </div>
  );
}

// ── 3.4 Gelombang ───────────────────────────────────────────────────
export function GelombangStage({ karya: k }: StageProps) {
  const current = usePlayer((s) => s.current);
  const playing = usePlayer((s) => s.playing);
  const toggle = usePlayer((s) => s.toggle);
  const isPlaying = current?.id === k.id && playing;
  const a = k.audio!;
  const seen = useDiscover<HTMLDivElement>(k.id);
  return (
    <div ref={seen} className={cn("rounded-md border border-line p-4 transition-[box-shadow,background-color] duration-700", isPlaying ? "bg-tint/60 shadow-[0_0_0_1px_var(--accent),0_18px_40px_-18px_rgba(107,53,255,0.5)]" : "bg-surface")}>
      <div className="flex items-center gap-4">
        <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-lg shadow-md">
          <KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" />
          {isPlaying && <span className="absolute inset-0 rounded-lg ring-2 ring-inset ring-white/50" />}
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/k/${k.id}`} className="block truncate text-[17px] font-semibold tracking-[-0.01em] text-ink">
            {k.title}
          </Link>
          <p className="tabular mt-1 font-mono text-[12px] text-muted">
            {a.bpm} BPM · {a.key} · {formatDuration(a.durationSec)}
          </p>
          {k.wantsCritique && <p className="mt-1.5 text-[12px] font-semibold text-accent">Minta kritik: {k.critiqueFocus?.join(", ")}</p>}
        </div>
        <button
          type="button"
          data-jev={`play-${k.id}`}
          onClick={() => toggle(k)}
          aria-label={isPlaying ? `Jeda ${k.title}` : `Putar ${k.title}`}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-glow transition-transform active:scale-95"
        >
          {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
        </button>
      </div>
      <Waveform karya={k} className="mt-4" height={56} />
    </div>
  );
}

// ── 3.6 Halaman ─────────────────────────────────────────────────────
export function HalamanStage({ karya: k }: StageProps) {
  const t = k.text!;
  const poem = t.kind === "puisi";
  return (
    <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="paper-grain group relative block overflow-hidden rounded-md border border-line bg-[#fdfcf8] px-6 pb-6 pt-7 text-[#12131a] dark:bg-[#15111f] dark:text-paper sm:px-9">
      <h3 className={cn("font-display text-[1.9rem] font-normal leading-[1.1] tracking-[-0.02em]", poem && "text-center")}>{k.title}</h3>
      {t.series && <p className="mt-2 text-[12px] font-semibold text-muted">Bab {t.series.bab}/{t.series.total}</p>}
      <div className={cn("relative mt-5 max-h-[13.5rem] overflow-hidden font-display text-[1.05rem] leading-[1.75]", poem && "text-center italic")}>
        {poem ? (
          t.body.slice(0, 9).map((l, i) => (l ? <p key={i}>{l}</p> : <br key={i} />))
        ) : (
          <>
            <p className="first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-display first-letter:text-[3.4rem] first-letter:leading-[0.8] first-letter:text-accent">{t.body[0]}</p>
            <p className="mt-3">{t.body[1]}</p>
          </>
        )}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#fdfcf8] to-transparent dark:from-[#15111f]" />
      </div>
      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent transition-transform group-hover:translate-x-0.5">
        Lanjut baca <span aria-hidden>→</span>
      </span>
    </Link>
  );
}

// ── 3.3 Cetak ───────────────────────────────────────────────────────
export function CetakStage({ karya: k }: StageProps) {
  const p = k.photo!;
  return (
    <div className="rounded-md bg-deep p-4 sm:p-6">
      <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="block border-[6px] border-white bg-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)]">
        {art(k)}
      </Link>
      <p className="tabular mt-4 font-mono text-[11px] tracking-wide text-white/70">
        {p.camera} · {p.lens} · {p.aperture} · {p.shutter} · ISO {p.iso}
      </p>
      {p.series && (
        <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar" aria-label="Lembar kontak seri">
          {karyaBy(k.owner).filter((x) => x.format === "cetak").slice(0, p.series).map((x) => (
            <Link key={x.id} href={`/k/${x.id}`} className={cn("h-10 w-14 shrink-0 overflow-hidden border border-white/20", x.id === k.id && "ring-2 ring-lavender")}>
              <KaryaArt karya={x} ratio={3 / 2} fit="cover" sizes="56px" className="h-full w-full" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// ── 3.5 Layar ───────────────────────────────────────────────────────
/** Pratinjau bisu hanya untuk kartu aktif, setelah jeda singkat: scroll cepat tidak mengunduh apa pun. */
function VideoPreview({ karya: k, active }: StageProps) {
  const dwell = useDwell(active);
  const [failed, setFailed] = useState(false);
  const url = k.media?.video;
  if (!dwell || !url || failed) return null;
  return <video src={url.replace(".720p.", ".480p.")} muted loop autoPlay playsInline preload="none" disablePictureInPicture aria-hidden onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />;
}

/**
 * Pemutar penuh di halaman detail. Unggahan hasil Lambda diputar lewat HLS
 * (segmen bertanda tangan, seek instan, tidak ada tautan berkas utuh di DOM):
 * native di Safari, hls.js yang dimuat malas di browser lain. MP4 jadi cadangan.
 */
export function VideoViewer({ karya: k }: { karya: Karya }) {
  const ref = useRef<HTMLVideoElement>(null);
  const hls = k.media?.hls;
  const mp4 = k.media!.video;
  useEffect(() => {
    const el = ref.current;
    // Syarat `typeof window` dilipat saat build: tanpa itu hls.js (152 KiB gzip) ikut masuk Worker.
    if (typeof window === "undefined" || !el || !hls) return;
    if (el.canPlayType("application/vnd.apple.mpegurl")) {
      el.src = hls;
      return;
    }
    let player: { destroy(): void } | null = null;
    let alive = true;
    import("hls.js")
      .then(({ default: Hls }) => {
        if (!alive) return;
        if (!Hls.isSupported()) {
          el.src = mp4 ?? "";
          return;
        }
        const h = new Hls({ maxBufferLength: 20 });
        h.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) {
            h.destroy();
            if (mp4) el.src = mp4;
          }
        });
        h.loadSource(hls);
        h.attachMedia(el);
        player = h;
      })
      .catch(() => mp4 && (el.src = mp4));
    return () => {
      alive = false;
      player?.destroy();
    };
  }, [hls, mp4]);
  return (
    <div data-protect-zone="" className="relative overflow-hidden rounded-lg bg-black">
      <video
        ref={ref}
        src={hls ? undefined : mp4}
        poster={k.media?.src?.display || `/mock/${k.id}-1280.webp`}
        controls
        playsInline
        preload="metadata"
        controlsList={k.protection?.allowDownload ? undefined : "nodownload noremoteplayback"}
        disablePictureInPicture
        className="block max-h-[78vh] w-full"
        aria-label={k.title}
      />
    </div>
  );
}

export function LayarStage({ karya: k, active }: StageProps) {
  const v = k.video!;
  return (
    <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="group block overflow-hidden rounded-md bg-black">
      <div className="relative py-[6%]">
        <div className="relative overflow-hidden" style={{ aspectRatio: "2.39" }}>
          <div className={cn("absolute inset-0 transition-transform duration-[6000ms] ease-linear", active ? "scale-[1.12] translate-x-[-3%]" : "scale-100")}>
            <KaryaArt karya={k} ratio={2.39} fit="cover" className="h-full w-full" />
            <VideoPreview karya={k} active={active} />
          </div>
          {active && <span className="absolute left-3 top-3 rounded bg-black/60 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">Pratinjau · tanpa suara</span>}
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-transform group-hover:scale-105">
              <Play className="ml-1 h-6 w-6 fill-current" />
            </span>
          </span>
          <span className="tabular absolute bottom-3 right-3 rounded bg-black/60 px-2 py-0.5 font-mono text-[11px] text-white">{v.duration}</span>
        </div>
      </div>
      <div className="relative mx-4 mb-4 h-1 rounded-full bg-white/15">
        {v.chapters.map((c) => (
          <span key={c} className="absolute top-1/2 h-2.5 w-[2px] -translate-y-1/2 bg-white/60" style={{ left: `${c * 100}%` }} />
        ))}
      </div>
    </Link>
  );
}

// ── 3.7 Repo ────────────────────────────────────────────────────────
const TOKEN = /(\b(?:export|function|return|const|let|import|from|await|async)\b)|(\.\w+(?=\())|(\b\d+\b)/g;

/** Tokenizer kecil: kata kunci, pemanggilan method, angka. Aman tanpa innerHTML. */
function highlight(code: string) {
  return code.split(String.fromCharCode(10)).map((line, i) => {
    const parts: React.ReactNode[] = [];
    let last = 0;
    for (const m of line.matchAll(TOKEN)) {
      if (m.index > last) parts.push(line.slice(last, m.index));
      const cls = m[1] ? "text-lavender" : m[2] ? "text-[#5fd3a2]" : "text-[#f2c46d]";
      parts.push(<span key={m.index} className={cls}>{m[0]}</span>);
      last = m.index + m[0].length;
    }
    parts.push(line.slice(last));
    return (
      <div key={i} className="whitespace-pre">
        <span className="mr-3 inline-block w-4 text-right text-white/25">{i + 1}</span>
        {parts}
      </div>
    );
  });
}

export function RepoStage({ karya: k }: StageProps) {
  const c = k.code!;
  const colors = ["#c9b8ff", "#5fd3a2", "#f2c46d"];
  return (
    <div className="overflow-hidden rounded-md border border-[#221c38] bg-[#0b0817] text-paper">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5 font-mono text-[12px]">
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </span>
        <span className="ml-2 text-white/70">{c.repo}</span>
        {c.live && (
          <span className="ml-auto flex items-center gap-1.5 text-[#5fd3a2]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5fd3a2] motion-safe:animate-[pulse-dot_2s_infinite]" /> live
          </span>
        )}
      </div>
      <div className="grid sm:grid-cols-[1fr_1.15fr]">
        <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="relative border-b border-white/10 p-3 sm:border-b-0 sm:border-r">
          <div className="overflow-hidden rounded-md bg-paper">
            <AppPreview />
          </div>
        </Link>
        <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-[1.7] text-white/85">{highlight(c.snippet)}</pre>
      </div>
      <div className="flex h-1.5" aria-label="Komposisi bahasa">
        {c.languages.map((l, i) => (
          <span key={l.name} style={{ width: `${l.pct}%`, background: colors[i] }} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[12px]">
        {c.languages.map((l, i) => (
          <span key={l.name} className="tabular flex items-center gap-1.5 text-white/70">
            <span className="h-2 w-2 rounded-full" style={{ background: colors[i] }} /> {l.name} {l.pct}%
          </span>
        ))}
        <span className="text-white/50">{c.activity}</span>
        <Link href={`/k/${k.id}`} className="ml-auto inline-flex items-center gap-1 rounded-full bg-lavender px-3 py-1.5 font-semibold text-night">
          Coba demo <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

function AppPreview() {
  const rows = [
    ["Beras 5kg", 12, "#1f9d6b"],
    ["Minyak 2L", 4, "#b7791f"],
    ["Gula 1kg", 18, "#1f9d6b"],
    ["Telur (kg)", 2, "#d6455d"],
  ] as const;
  return (
    <div className="p-3 text-[11px] text-ink">
      <div className="flex items-center justify-between">
        <span className="font-semibold">Warung Bu Tini</span>
        <span className="rounded-full bg-tint px-1.5 text-[9px] font-semibold text-accent">offline ✓</span>
      </div>
      <div className="mt-2 space-y-1">
        {rows.map(([n, q, c]) => (
          <div key={n} className="flex items-center justify-between rounded bg-white px-2 py-1 shadow-sm">
            <span>{n}</span>
            <span className="tabular font-semibold" style={{ color: c }}>{q}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 rounded bg-accent py-1 text-center text-[10px] font-semibold text-white">+ Catat mutasi</div>
    </div>
  );
}

// ── 3.8 Cartridge ───────────────────────────────────────────────────
export function CartridgeStage({ karya: k, active }: StageProps) {
  const g = k.game!;
  const [playing, setPlaying] = useState(false);
  return (
    <div className="relative bg-[#1a1423] p-3 text-paper [clip-path:polygon(22px_0,100%_0,100%_100%,0_100%,0_22px)] sm:p-4" style={{ borderRadius: 14 }}>
      <div className="mb-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-widest text-white/50">
        <span>{g.jamLabel}</span>
        <span>{g.platforms.join(" · ")}</span>
      </div>
      <div className="relative overflow-hidden rounded-md border-2 border-black" style={{ aspectRatio: "16/9" }}>
        {playing ? (
          <MiniGame onExit={() => setPlaying(false)} />
        ) : (
          <>
            <Artwork scene="pixel" seed={k.art.seed} palette={k.palette} ratio={16 / 9} fit="cover" className="h-full w-full" />
            {/* loop gameplay: sprite bergerak saat kartu aktif */}
            <div className={cn("absolute bottom-[22%] h-[12%] w-[5%] bg-[#f6d186] shadow-[0_0_0_3px_#12131a]", active ? "motion-safe:animate-[walk_4s_steps(16)_infinite]" : "left-[20%]")} style={{ left: active ? undefined : "20%" }} />
            <div className={cn("absolute bottom-[40%] right-[18%] h-[14%] w-[6%] rounded-t-full bg-white/80", active && "motion-safe:animate-[ghost_2.4s_ease-in-out_infinite]")} />
            <style>{`@keyframes walk{0%{left:12%}50%{left:70%}100%{left:12%}}@keyframes ghost{0%,100%{transform:translateY(0);opacity:.8}50%{transform:translateY(-14px);opacity:.4}}`}</style>
            <button type="button" onClick={() => setPlaying(true)} className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors hover:bg-black/25" aria-label={`Main ${k.title} di browser`}>
              <span className="inline-flex items-center gap-2 rounded-full bg-[#7bc8a4] px-4 py-2 font-mono text-[12px] font-bold uppercase text-[#12131a] shadow-[0_3px_0_#12131a]">
                <Gamepad2 className="h-4 w-4" /> Main di browser
              </span>
            </button>
          </>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between text-[12px]">
        <span className="font-mono text-white/70">⌨ {g.controls}</span>
        {k.credits && <span className="text-white/50">Kredit: {k.credits.map((c) => c.role).join(", ")}</span>}
      </div>
    </div>
  );
}

function AlasFallback({ karya: k }: { karya: Karya }) {
  return (
    <div className="flex h-full items-end justify-center pb-8">
      <div className="h-48 w-48 overflow-hidden rounded-full opacity-90">
        <Artwork scene="portrait" seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full" />
      </div>
    </div>
  );
}

// ── 3.9 Alas ────────────────────────────────────────────────────────
export function AlasStage({ karya: k, active }: StageProps) {
  const m = k.model!;
  const [wire, setWire] = useState(false);
  const [touched, setTouched] = useState(false);
  const dwell = useDwell(active);
  return (
    <div className="relative overflow-hidden rounded-md bg-[radial-gradient(120%_90%_at_50%_10%,var(--surface),var(--surface-sunken))]">
      <div className="relative h-[300px]" onPointerDown={() => setTouched(true)}>
        {dwell || touched ? (
          <WebGLGate fallback={<AlasFallback karya={k} />}>
            <ObjectViewer shape={m.shape} wire={wire} />
          </WebGLGate>
        ) : (
          <div className="flex h-full items-end justify-center pb-8">
            <div className="h-48 w-48 overflow-hidden rounded-full opacity-90">
              <Artwork scene="portrait" seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full" />
            </div>
          </div>
        )}
        <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-surface/80 px-2.5 py-1 text-[11px] font-semibold text-muted backdrop-blur">
          <RotateCcw className="h-3.5 w-3.5" /> geser untuk memutar
        </span>
      </div>
      <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[12px]">
        <span className="tabular font-mono text-muted">
          {m.poly} poly · {m.tools.join(" · ")}
        </span>
        <button type="button" onClick={() => setWire((w) => !w)} aria-pressed={wire} className={cn("rounded-full px-2.5 py-1 font-semibold", wire ? "bg-ink text-bg" : "text-muted hover:bg-sunken")}>
          Wireframe
        </button>
      </div>
    </div>
  );
}

// ── 3.10 Studi Kasus ────────────────────────────────────────────────
export function StudiKasusStage({ karya: k }: StageProps) {
  const [pos, setPos] = useState(50);
  const c = k.caseStudy!;
  return (
    <div className="rounded-md border border-line bg-sunken p-4">
      <div className="relative mx-auto aspect-[4/3] max-w-md select-none overflow-hidden rounded-xl" aria-label="Perbandingan sebelum dan sesudah">
        <div className="absolute inset-0 flex items-center justify-center bg-[#ebe7df] p-4">
          <CheckoutBefore />
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-tint p-4" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
          <CheckoutAfter />
        </div>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent" style={{ left: `${pos}%` }}>
          <span className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-white shadow-glow">⇆</span>
        </div>
        <span className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-muted">Sebelum · 6 langkah</span>
        <span className="absolute right-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">Sesudah · 2 langkah</span>
        <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Geser sebelum/sesudah" className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
      </div>
      <dl className="mt-4 space-y-1.5 text-[13px]">
        <div className="flex gap-2"><dt className="w-20 shrink-0 font-semibold text-muted">Masalah</dt><dd>{c.problem}</dd></div>
        <div className="flex gap-2"><dt className="w-20 shrink-0 font-semibold text-muted">Solusi</dt><dd>{c.solution}</dd></div>
        <div className="flex gap-2"><dt className="w-20 shrink-0 font-semibold text-accent">Hasil</dt><dd className="font-semibold">{c.result}</dd></div>
      </dl>
    </div>
  );
}

// ── 3.11 Lookbook ───────────────────────────────────────────────────
export function LookbookStage({ karya: k }: StageProps) {
  const [loupe, setLoupe] = useState(false);
  const lens = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const kr = k.kriya!;
  return (
    <div className="grid gap-4 rounded-md bg-sunken p-3 sm:grid-cols-[1.1fr_1fr] sm:p-4">
      <div
        className="relative cursor-zoom-in overflow-hidden rounded-[8px]"
        onPointerEnter={() => setLoupe(true)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const y = (e.clientY - r.top) / r.height;
          if (lens.current) lens.current.style.cssText = `left:${x * 100}%;top:${y * 100}%`;
          if (inner.current) inner.current.style.transform = `translate(${-x * 100}%, ${-y * 100}%) translate(64px, 64px)`;
        }}
        onPointerLeave={() => setLoupe(false)}
        data-jev={`karya-${k.id}`}
      >
        {art(k)}
        {loupe && (
          <div
            ref={lens}
            className="pointer-events-none absolute h-32 w-32 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-[3px] border-white shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
          >
            <div ref={inner} className="absolute left-0 top-0 w-[480px] will-change-transform">
              <KaryaArt karya={k} sizes="480px" className="block h-auto w-full" />
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-col justify-between gap-4 py-1">
        <div>
          <p className="font-display text-xl leading-snug">{k.description}</p>
        </div>
        <dl className="space-y-2 text-[13px]">
          <div className="flex justify-between border-b border-line pb-2"><dt className="text-muted">Asal</dt><dd className="font-semibold">📍 {kr.origin}</dd></div>
          <div className="flex justify-between border-b border-line pb-2"><dt className="text-muted">Teknik</dt><dd className="font-semibold">{kr.technique}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Durasi</dt><dd className="font-semibold">{kr.duration}</dd></div>
        </dl>
        <p className="text-[12px] text-muted">Arahkan kursor untuk lup tekstur ◯</p>
      </div>
    </div>
  );
}

// ── 3.12 Panggung ───────────────────────────────────────────────────
export function PanggungStage({ karya: k, active }: StageProps) {
  return (
    <div className="flex gap-4 rounded-md bg-night p-4 text-paper">
      <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="relative w-[44%] shrink-0 overflow-hidden rounded-lg" style={{ aspectRatio: "9/16" }}>
        <div className={cn("absolute inset-0 transition-transform duration-[5000ms]", active && "scale-110")}>
          <KaryaArt karya={k} ratio={9 / 16} fit="cover" className="h-full w-full" />
          <VideoPreview karya={k} active={active} />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_55%,transparent,rgba(0,0,0,0.85))]" />
        <span className="tabular absolute bottom-2 right-2 rounded bg-black/60 px-1.5 font-mono text-[11px]">{k.video?.duration}</span>
      </Link>
      <div className="flex min-w-0 flex-col py-1">
        <p className="eyebrow text-lavender">Daftar pemeran</p>
        <dl className="mt-3 space-y-2.5 text-[13px]">
          <div><dt className="text-white/50">Koreografer & penari</dt><dd className="font-semibold">{findCreator(k.owner)?.name}</dd></div>
          {k.id === "p-tari-sunyi" && (
            <>
              <div><dt className="text-white/50">Gamelan</dt><dd className="font-semibold">Sanggar Semara Ratih</dd></div>
              <div><dt className="text-white/50">Tata cahaya</dt><dd className="font-semibold">Komang Arya</dd></div>
            </>
          )}
        </dl>
        <p className="mt-auto pt-4 text-[13px] leading-relaxed text-white/70">{k.description}</p>
      </div>
    </div>
  );
}

// ── 3.13 Buku ───────────────────────────────────────────────────────
function ResumeLink({ id, pages }: { id: string; pages: number }) {
  const [last, setLast] = useState<number | null>(null);
  useEffect(() => {
    const p = readProgress(id).last;
    // localStorage baru terbaca setelah hidrasi
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p && p > 2 && p <= pages) setLast(p);
  }, [id, pages]);
  if (last == null) return null;
  return (
    <Link href={`/imersif/buku/${id}?hal=${last}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold text-ink hover:bg-surface">
      Lanjut hal. {last}
    </Link>
  );
}

export function BukuStage({ karya: k }: StageProps) {
  const b = k.book!;
  const thickness = Math.min(26, 6 + b.pages * 0.5);
  return (
    <div className="flex items-center gap-6 rounded-md bg-[linear-gradient(180deg,var(--surface-sunken),var(--surface))] px-5 py-7 sm:px-8">
      <Link href={`/imersif/buku/${k.id}`} data-jev={`karya-${k.id}`} className="group relative shrink-0 [perspective:900px]" aria-label={`Buka buku ${k.title}`}>
        <div className="relative h-[220px] w-[150px] transition-transform duration-700 ease-[var(--ease-emphasized)] [transform-style:preserve-3d] [transform:rotateY(-18deg)_rotateX(4deg)] group-hover:[transform:rotateY(-28deg)_rotateX(6deg)]">
          {/* halaman (ketebalan) */}
          <div className="absolute right-0 top-[3px] h-[214px] origin-right bg-[repeating-linear-gradient(90deg,#f4f2ee_0_1px,#e1ddd5_1px_2px)]" style={{ width: thickness, transform: `rotateY(90deg) translateX(${thickness / 2}px) translateZ(${-thickness / 2 + 1}px)` }} />
          {/* halaman dalam yang terlihat saat sampul terbuka */}
          <div className="absolute inset-[3px] overflow-hidden bg-[#fbfaf7] shadow-inner">
            <ComicPanel seed={k.art.seed + 5} ratio={150 / 220} palette={k.palette} className="h-full w-full !border-0 opacity-90" />
          </div>
          {/* sampul */}
          <div className="absolute inset-0 origin-left overflow-hidden rounded-r-[3px] shadow-[6px_10px_30px_-8px_rgba(0,0,0,0.45)] transition-transform duration-700 ease-[var(--ease-emphasized)] [backface-visibility:hidden] group-hover:[transform:rotateY(-32deg)]">
            {k.id === "b-kos-angker" ? <Artwork scene={k.art.scene} seed={k.art.seed} palette={["#0b0817", "#2f2750", "#f2c46d", "#ef8354", "#c9b8ff"]} ratio={150 / 220} fit="cover" className="h-full w-full" /> : <KaryaArt karya={k} ratio={150 / 220} fit="cover" sizes="150px" className="h-full w-full" />}
            <div className="absolute inset-x-0 top-4 text-center">
              <p className="font-display text-[22px] font-black uppercase leading-none text-[#f2c46d] drop-shadow-[0_2px_0_#000]">{k.title}</p>
            </div>
            <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/35 to-transparent" />
          </div>
        </div>
      </Link>
      <div className="min-w-0">
        <p className="eyebrow text-muted">{b.cover} · {b.pages} halaman</p>
        <p className="mt-2 font-display text-2xl leading-tight">{k.title}</p>
        <ul className="mt-3 space-y-0.5 text-[13px] text-muted">
          {b.chapters.map((c) => (
            <li key={c.title}>
              <Link href={`/imersif/buku/${k.id}?hal=${c.start}`} className="group/bab flex items-baseline gap-2 rounded-md py-0.5 hover:text-ink">
                <span className="truncate">{c.title}</span>
                <span className="tabular ml-auto shrink-0 text-[11px] text-faint transition-transform group-hover/bab:-translate-x-0.5">hal. {c.start}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Link href={`/imersif/buku/${k.id}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-bg">
            <BookOpen className="h-4 w-4" /> Baca ▸
          </Link>
          <ResumeLink id={k.id} pages={b.pages} />
        </div>
      </div>
    </div>
  );
}

// ── 3.14 Dunia ──────────────────────────────────────────────────────
export function DuniaStage({ karya: k, active, live }: StageProps) {
  const d = k.dunia!;
  const dwell = useDwell(active);
  const poster = <KaryaArt karya={k} ratio={16 / 10} fit="cover" sizes="(max-width: 768px) 100vw, 860px" className="h-full w-full" title={k.title} />;
  return (
    <div className="overflow-hidden rounded-md border border-line">
      <div className="relative h-[280px] bg-[#e6eef0] sm:h-[320px]">
        {live && dwell ? <WebGLGate fallback={poster}><DuniaMini /></WebGLGate> : poster}
        <FloorplanMini className="absolute bottom-3 right-3 h-[74px] w-[104px] rounded-lg border border-line bg-surface/90 p-1.5 shadow-md backdrop-blur" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
          <Sun className="h-3.5 w-3.5 text-warning" /> Matahari nyata · {d.location}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 bg-surface px-4 py-3">
        <span className="tabular text-[13px] text-muted">
          {d.rooms} ruang · {d.area} m² · {d.location}
        </span>
        <Link href={`/imersif/dunia/${d.manifestId}`} data-jev={`karya-${k.id}`} className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent shadow-glow">
          <Maximize2 className="h-4 w-4" /> Masuk ▸
        </Link>
      </div>
    </div>
  );
}

export function FloorplanMini({ className, highlight }: { className?: string; highlight?: string }) {
  return (
    <svg viewBox={FLOORPLAN_VIEWBOX} className={className} aria-label="Denah mini">
      {manifest.rooms.map(({ id, rect: r }) => (
        <rect key={id} x={r[0]} y={r[1]} width={r[2] - r[0]} height={r[3] - r[1]} fill={highlight === id ? "var(--accent)" : "var(--surface-tint)"} fillOpacity={highlight === id ? 0.5 : 1} stroke="var(--text)" strokeWidth={0.07} />
      ))}
    </svg>
  );
}

// ── Karya web ───────────────────────────────────────────────────────
function SiteBar({ site }: { site: NonNullable<Karya["site"]> }) {
  return (
    <div className="flex items-center gap-2 border-b border-white/10 bg-[#141022] px-3 py-2 font-mono text-[11px] text-white/70">
      <span className="flex gap-1.5" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
      </span>
      <Globe2 className="ml-2 h-3.5 w-3.5 text-white/40" />
      <span className="truncate">{site.host}</span>
      <a href={site.url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex shrink-0 items-center gap-1 font-sans text-[12px] font-semibold text-lavender hover:text-white">
        Buka situs <ArrowUpRight className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}

export function SitusStage({ karya: k }: StageProps) {
  const s = k.site!;
  const playable = k.craft === "game";
  return (
    <div className="overflow-hidden rounded-md border border-[#221c38] bg-[#0b0817] text-paper">
      <SiteBar site={s} />
      <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="group relative block aspect-[16/10] overflow-hidden" aria-label={`Pratinjau ${k.title}`}>
        <KaryaArt karya={k} ratio={16 / 10} fit="cover" sizes="(max-width: 768px) 100vw, 640px" className="h-full w-full transition-transform duration-700 ease-[var(--ease-standard)] group-hover:scale-[1.03]" />
        <span className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 to-transparent" />
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-semibold text-night">
          {playable ? <Gamepad2 className="h-4 w-4" /> : <Globe2 className="h-4 w-4" />} {playable ? "Main langsung di browser" : "Karya web interaktif"}
        </span>
      </Link>
    </div>
  );
}

/** Di halaman detail: pratinjau dulu, situsnya baru dimuat setelah diminta. */
export function SitusViewer({ karya: k }: { karya: Karya }) {
  const s = k.site!;
  const [live, setLive] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  return (
    <div className="overflow-hidden rounded-lg border border-[#221c38] bg-[#0b0817] text-paper">
      <SiteBar site={s} />
      <div ref={frame} className="relative aspect-video bg-black">
        {live ? (
          <iframe
            src={s.url}
            title={k.title}
            allow="autoplay; fullscreen; gamepad; xr-spatial-tracking; accelerometer; gyroscope"
            sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-forms"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <>
            <KaryaArt karya={k} ratio={16 / 9} fit="cover" priority sizes="(max-width: 1024px) 100vw, 860px" className="h-full w-full" title={k.title} />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/35">
              {s.embed ? (
                <button type="button" onClick={() => setLive(true)} className="inline-flex h-11 items-center gap-2 rounded-full bg-lavender px-5 text-[14px] font-semibold text-night shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-transform hover:scale-[1.03]">
                  <Play className="h-4 w-4 fill-current" /> {k.craft === "game" ? "Main di sini" : "Coba di sini"}
                </button>
              ) : (
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-lavender px-5 text-[14px] font-semibold text-night">
                  Buka di situs aslinya <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
              <span className="text-[12px] text-white/75">Berjalan di situs pembuatnya. Beberapa karya butuh WebGPU.</span>
            </div>
          </>
        )}
      </div>
      {live && (
        <div className="flex justify-end gap-2 border-t border-white/10 px-3 py-2">
          <button type="button" onClick={() => void frame.current?.requestFullscreen?.()} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[12px] font-semibold hover:bg-white/15">
            <Maximize2 className="h-3.5 w-3.5" /> Layar penuh
          </button>
          <button type="button" onClick={() => setLive(false)} className="h-8 rounded-full px-3 text-[12px] font-semibold text-white/70 hover:text-white">Tutup</button>
        </div>
      )}
    </div>
  );
}

// ── 3.2 Panel ───────────────────────────────────────────────────────
export function PanelStage({ karya: k }: StageProps) {
  return (
    <div className="rounded-md bg-sunken p-3">
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" style={{ containerType: "inline-size" }}>
        {[1.2, 0.8, 1.5, 1].map((w, i) => (
          <ComicPanel key={i} seed={k.art.seed * 10 + i} ratio={w} palette={k.palette} className="h-44 shrink-0" />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[12px] text-muted">← arah baca kiri ke kanan</span>
        <Link href={`/imersif/buku/b-kos-angker`} className="text-sm font-semibold text-accent">
          Baca bab ini →
        </Link>
      </div>
    </div>
  );
}

export const STAGES: Record<Karya["format"], (p: StageProps) => React.ReactNode> = {
  kanvas: KanvasStage,
  panel: PanelStage,
  cetak: CetakStage,
  gelombang: GelombangStage,
  layar: LayarStage,
  halaman: HalamanStage,
  repo: RepoStage,
  cartridge: CartridgeStage,
  alas: AlasStage,
  "studi-kasus": StudiKasusStage,
  lookbook: LookbookStage,
  panggung: PanggungStage,
  buku: BukuStage,
  dunia: DuniaStage,
  situs: SitusStage,
};
