"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Disc3, GripVertical, ListPlus, Pause, Play, Shuffle, SkipBack, SkipForward, Trash2, X } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { Ambience, ambienceVars, LiveBars, sceneFor, SCENES, Vinyl } from "@/components/audio/Ambience";
import { useAudioLevel } from "@/components/audio/useAudioLevel";
import { Segmented } from "@/components/ui/Segmented";
import type { Stem } from "@/lib/audio/synth";
import { formatDuration } from "@/lib/core/labels";
import type { Karya } from "@/lib/core/types";
import { findCreator } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { usePlayer } from "@/lib/stores/player";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

/**
 * Ruang Dengar: panel pemutar. Lagu yang ditemukan saat scroll atau tersimpan
 * di Rak bisa ditarik ke piringan (putar sekarang) atau ke antrean.
 * Sengaja tanpa scrim: kartu lagu di halaman tetap bisa ditarik ke sini.
 * Semua tarikan punya padanan tombol, jadi panel penuh bisa dipakai keyboard.
 */

type DropKind = "play" | "queue";

const DRAG_TYPE = "application/x-zavora-karya";

/** Putar sekarang, atau masuk antrean (bila belum ada yang diputar, langsung diputar). */
export function sendTrack(id: string, kind: DropKind) {
  const k = getKarya(id);
  if (!k?.audio) return;
  const p = usePlayer.getState();
  if (kind === "play" || !p.current) return p.play(k);
  if (p.current.id === id) return;
  p.enqueue(id);
  useUI.getState().toast({ title: `Masuk antrean: ${k.title}` });
}

/** Lacak drag bawaan browser dari tautan karya audio mana pun di halaman. */
export function useAudioDragTracking() {
  useEffect(() => {
    const onStart = (e: globalThis.DragEvent) => {
      const el = e.target as Element | null;
      const href = el?.closest?.("a[href]")?.getAttribute("href");
      const id = href?.match(/^\/k\/([^/?#]+)/)?.[1];
      if (!id || !getKarya(id)?.audio) return;
      e.dataTransfer?.setData(DRAG_TYPE, id);
      usePlayer.getState().setDragging(id);
    };
    const onEnd = () => usePlayer.getState().setDragging(null);
    document.addEventListener("dragstart", onStart);
    document.addEventListener("dragend", onEnd);
    document.addEventListener("drop", onEnd);
    return () => {
      document.removeEventListener("dragstart", onStart);
      document.removeEventListener("dragend", onEnd);
      document.removeEventListener("drop", onEnd);
    };
  }, []);
}

/** Target lepas: menerima drag bawaan (dari halaman) dan tarikan pointer (dari panel). */
function DropZone({ kind, pointerOver, className, children }: { kind: DropKind; pointerOver?: boolean; className?: string; children: (over: boolean, armed: boolean) => ReactNode }) {
  const dragging = usePlayer((s) => s.dragging);
  const [nativeOver, setNativeOver] = useState(false);
  const over = nativeOver || !!pointerOver;

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!usePlayer.getState().dragging) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setNativeOver(true);
  };
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setNativeOver(false);
    const id = e.dataTransfer.getData(DRAG_TYPE) || usePlayer.getState().dragging;
    if (id) sendTrack(id, kind);
  };

  return (
    <div
      data-drop={kind}
      className={className}
      onDragOver={onDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setNativeOver(false);
      }}
      onDrop={onDrop}
    >
      {children(over, !!dragging)}
    </div>
  );
}

interface Ghost {
  id: string;
  x: number;
  y: number;
  over: DropKind | null;
}

/** Tarikan pointer (mouse & sentuh). Tidak terpotong overflow karena bayangannya di portal. */
function useGhostDrag() {
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const start = useRef<{ id: string; x: number; y: number; active: boolean } | null>(null);

  const hit = (x: number, y: number): DropKind | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const d = el.closest("[data-drop]")?.getAttribute("data-drop");
      if (d) return d as DropKind;
    }
    return null;
  };

  const bind = (id: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const t = e.target as HTMLElement;
      if (e.button !== 0 || t.closest("button,a")) return;
      // di layar sentuh, baris tetap bisa di-scroll; tarik lewat pegangan
      if (e.pointerType !== "mouse" && !t.closest("[data-grip]")) return;
      start.current = { id, x: e.clientX, y: e.clientY, active: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = start.current;
      if (!s) return;
      if (!s.active && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
      s.active = true;
      setGhost({ id: s.id, x: e.clientX, y: e.clientY, over: hit(e.clientX, e.clientY) });
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const s = start.current;
      start.current = null;
      setGhost(null);
      if (!s?.active) return;
      const kind = hit(e.clientX, e.clientY);
      if (kind) sendTrack(s.id, kind);
    },
    onPointerCancel: () => {
      start.current = null;
      setGhost(null);
    },
  });

  return { ghost, bind };
}

function Thumb({ karya: k, size = 44 }: { karya: Karya; size?: number }) {
  return (
    <span className="relative block shrink-0 overflow-hidden rounded-lg" style={{ width: size, height: size }}>
      <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full" grain={false} />
    </span>
  );
}

function ago(at: number) {
  const m = Math.floor((Date.now() - at) / 60000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} jam lalu` : `${Math.floor(h / 24)} hari lalu`;
}

export function RuangDengar() {
  const open = usePlayer((s) => s.panelOpen);
  const setPanel = usePlayer((s) => s.setPanel);
  const pathname = usePathname();
  const hidden = pathname.startsWith("/imersif");
  const show = open && !hidden;
  const closeRef = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const { ghost, bind } = useGhostDrag();

  useEffect(() => {
    if (!show) return;
    restore.current = document.activeElement as HTMLElement;
    const t = window.setTimeout(() => closeRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanel(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      restore.current?.focus?.();
    };
  }, [show, setPanel]);

  const ghostKarya = ghost ? getKarya(ghost.id) : undefined;

  return (
    <>
      <AnimatePresence>
        {show && (
          <motion.section
            role="dialog"
            aria-modal={false}
            aria-label="Ruang Dengar"
            data-theme="dark"
            initial={{ x: 40, y: 24, opacity: 0 }}
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={{ x: 40, y: 24, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            className="fixed inset-x-0 bottom-0 z-[70] flex h-[88dvh] flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#0d0a18]/95 text-paper shadow-[0_30px_80px_-20px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:top-4 sm:h-auto sm:w-[420px] sm:rounded-[28px]"
          >
            <header className="flex items-center justify-between px-5 pb-3 pt-4">
              <p className="flex items-center gap-2 text-[15px] font-semibold">
                <Disc3 className="h-[18px] w-[18px] text-lavender" /> Ruang Dengar
              </p>
              <button ref={closeRef} type="button" onClick={() => setPanel(false)} aria-label="Tutup Ruang Dengar" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-5">
              <Deck pointerOver={ghost?.over === "play"} />
              <QueueSection pointerOver={ghost?.over === "queue"} />
              <Library bind={bind} />
              <p className="px-1 text-[11.5px] leading-relaxed text-white/40">Tarik lagu ke piringan untuk memutar, atau ke antrean. Kartu lagu di halaman juga bisa ditarik ke sini.</p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      {ghost && ghostKarya && typeof document !== "undefined" &&
        createPortal(
          <div className="pointer-events-none fixed z-[95] flex w-56 items-center gap-2.5 rounded-2xl border border-white/15 bg-[#17122a] p-2 text-paper shadow-2xl" style={{ left: ghost.x + 8, top: ghost.y + 8, transform: "rotate(-3deg)" }}>
            <Thumb karya={ghostKarya} size={36} />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold">{ghostKarya.title}</p>
              <p className="truncate text-[11.5px] text-lavender">{ghost.over === "play" ? "Lepas untuk memutar" : ghost.over === "queue" ? "Lepas untuk antre" : "Tarik ke piringan"}</p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function Deck({ pointerOver }: { pointerOver: boolean }) {
  const current = usePlayer((s) => s.current);
  const playing = usePlayer((s) => s.playing);
  const position = usePlayer((s) => s.position);
  const muted = usePlayer((s) => s.muted);
  const queueLen = usePlayer((s) => s.queue.length);
  const { toggle, seek, next, prev, toggleStem } = usePlayer.getState();
  const stage = useRef<HTMLDivElement>(null);
  useAudioLevel(stage, playing && !!current);

  return (
    <DropZone kind="play" pointerOver={pointerOver}>
      {(over, armed) =>
        current ? (
          <div
            ref={stage}
            data-playing={playing}
            style={ambienceVars(current)}
            className={cn("relative isolate overflow-hidden rounded-[22px] transition-shadow duration-300", (over || pointerOver) ? "shadow-[0_0_0_2px_var(--zv-lavender),0_0_40px_rgba(201,184,255,0.45)]" : armed && "shadow-[0_0_0_1px_rgba(201,184,255,0.5)]")}
          >
            <Ambience karya={current} scene={sceneFor(current)} />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,6,15,0.5),rgba(8,6,15,0.85))]" />
            <div className="relative p-4">
              <div className="flex items-center gap-4">
                <Vinyl karya={current} spinning={playing} size={116} />
                <div className="min-w-0 flex-1">
                  <p className="eyebrow text-lavender">{SCENES[sceneFor(current)].name}</p>
                  <Link href={`/k/${current.id}`} className="mt-1.5 block truncate text-[18px] font-semibold tracking-[-0.01em] hover:underline">{current.title}</Link>
                  <p className="truncate text-[13px] text-white/70">{findCreator(current.owner)?.name} · {current.sub}</p>
                  <LiveBars active={playing} bars={22} className="mt-2.5 h-7 text-lavender" />
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2.5">
                <span className="tabular w-9 font-mono text-[11.5px] text-white/70">{formatDuration(position)}</span>
                <input
                  type="range"
                  min={0}
                  max={current.audio?.durationSec ?? 1}
                  step={1}
                  value={Math.min(position, current.audio?.durationSec ?? 1)}
                  onChange={(e) => seek(+e.target.value)}
                  aria-label="Posisi lagu"
                  aria-valuetext={`${formatDuration(position)} dari ${formatDuration(current.audio?.durationSec ?? 0)}`}
                  className="h-1 flex-1 accent-[#c9b8ff]"
                />
                <span className="tabular w-9 text-right font-mono text-[11.5px] text-white/70">{formatDuration(current.audio?.durationSec ?? 0)}</span>
              </div>
              <div className="mt-2 flex items-center justify-center gap-2">
                <button type="button" onClick={prev} aria-label="Lagu sebelumnya" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/10"><SkipBack className="h-[18px] w-[18px] fill-current" /></button>
                <button type="button" onClick={() => toggle()} aria-label={playing ? "Jeda" : "Putar"} className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-lavender text-night transition-transform active:scale-95">
                  {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
                </button>
                <button type="button" onClick={next} disabled={!queueLen} aria-label="Lagu berikutnya" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/10 disabled:opacity-35"><SkipForward className="h-[18px] w-[18px] fill-current" /></button>
              </div>
              {current.audio?.stems && (
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  {(current.audio.stems as Stem[]).map((s) => {
                    const on = !muted.includes(s);
                    return (
                      <button key={s} type="button" onClick={() => toggleStem(s)} aria-pressed={on} className={cn("h-7 rounded-full px-2.5 text-[11.5px] font-semibold transition-colors", on ? "bg-white/15 text-white" : "text-white/40 line-through")}>
                        {s}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {(over || pointerOver) && <div className="absolute inset-0 flex items-center justify-center bg-[#0d0a18]/70 text-[15px] font-semibold text-lavender">Lepas untuk memutar</div>}
          </div>
        ) : (
          <div className={cn("flex flex-col items-center gap-3 rounded-[22px] border border-dashed px-6 py-9 text-center transition-colors", over || pointerOver ? "border-lavender bg-white/5" : "border-white/20")}>
            <span className="relative flex h-24 w-24 items-center justify-center rounded-full [background:repeating-radial-gradient(circle,#1a1524_0_2px,#231d30_2px_3px)]">
              <span className="h-7 w-7 rounded-full bg-lavender/30" />
            </span>
            <p className="text-[14.5px] font-semibold">{over || pointerOver ? "Lepas untuk memutar" : "Piringan masih kosong"}</p>
            <p className="max-w-[16rem] text-[12.5px] text-white/55">Tarik lagu dari bawah atau dari halaman ke sini.</p>
          </div>
        )
      }
    </DropZone>
  );
}

function QueueSection({ pointerOver }: { pointerOver: boolean }) {
  const queue = usePlayer((s) => s.queue);
  const { reorder, shuffle, clearQueue } = usePlayer.getState();
  return (
    <DropZone kind="queue" pointerOver={pointerOver}>
      {(over, armed) => (
        <section aria-label="Antrean" className={cn("rounded-[20px] p-1 transition-colors", (over || pointerOver) && "bg-white/[0.06]", armed && !over && "bg-white/[0.02]")}>
          <div className="flex items-center justify-between px-2 py-1.5">
            <p className="text-[13px] font-semibold">Berikutnya <span className="tabular font-normal text-white/45">{queue.length}</span></p>
            {queue.length > 1 && (
              <span className="flex gap-1">
                <button type="button" onClick={shuffle} aria-label="Acak antrean" className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"><Shuffle className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={clearQueue} aria-label="Kosongkan antrean" className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"><Trash2 className="h-3.5 w-3.5" /></button>
              </span>
            )}
          </div>
          {queue.length ? (
            <Reorder.Group axis="y" values={queue} onReorder={reorder} className="space-y-1">
              {queue.map((id, i) => <QueueItem key={id} id={id} index={i} />)}
            </Reorder.Group>
          ) : (
            <p className={cn("rounded-2xl border border-dashed px-3 py-4 text-center text-[12.5px]", over || pointerOver ? "border-lavender text-lavender" : "border-white/15 text-white/45")}>
              {over || pointerOver ? "Lepas untuk antre" : "Antrean kosong. Tarik lagu ke sini."}
            </p>
          )}
        </section>
      )}
    </DropZone>
  );
}

function QueueItem({ id, index }: { id: string; index: number }) {
  const controls = useDragControls();
  const k = getKarya(id);
  const queue = usePlayer((s) => s.queue);
  const { reorder, dequeue, play } = usePlayer.getState();
  if (!k) return null;
  const move = (delta: number) => {
    const to = index + delta;
    if (to < 0 || to >= queue.length) return;
    const next = [...queue];
    next.splice(index, 1);
    next.splice(to, 0, id);
    reorder(next);
  };
  return (
    <Reorder.Item value={id} dragListener={false} dragControls={controls} className="flex items-center gap-2 rounded-2xl bg-white/[0.05] p-1.5 pr-2" whileDrag={{ scale: 1.02, boxShadow: "0 12px 30px -10px rgba(0,0,0,0.6)" }}>
      <button
        type="button"
        onPointerDown={(e) => controls.start(e)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            move(e.key === "ArrowUp" ? -1 : 1);
          }
        }}
        aria-label={`Urutan ${index + 1}: ${k.title}. Panah atas atau bawah untuk memindah`}
        className="inline-flex h-9 w-6 shrink-0 touch-none cursor-grab items-center justify-center rounded-md text-white/40 hover:text-white active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <Thumb karya={k} size={38} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold">{k.title}</p>
        <p className="truncate text-[11.5px] text-white/50">{findCreator(k.owner)?.name}</p>
      </div>
      <button type="button" onClick={() => play(k)} aria-label={`Putar ${k.title} sekarang`} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"><Play className="h-3.5 w-3.5 fill-current" /></button>
      <button type="button" onClick={() => dequeue(id)} aria-label={`Hapus ${k.title} dari antrean`} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"><X className="h-3.5 w-3.5" /></button>
    </Reorder.Item>
  );
}

function Library({ bind }: { bind: ReturnType<typeof useGhostDrag>["bind"] }) {
  const [tab, setTab] = useState<"temuan" | "rak">("temuan");
  const discovered = usePlayer((s) => s.discovered);
  const rak = useSession((s) => s.rak);
  const currentId = usePlayer((s) => s.current?.id);
  const queue = usePlayer((s) => s.queue);
  const saved = useMemo(() => rak.map(getKarya).filter((k): k is Karya => !!k?.audio), [rak]);
  const found = useMemo(() => discovered.map((d) => ({ k: getKarya(d.id), at: d.at })).filter((d): d is { k: Karya; at: number } => !!d.k?.audio), [discovered]);
  const rows = tab === "temuan" ? found.map((d) => ({ k: d.k, note: ago(d.at) })) : saved.map((k) => ({ k, note: k.sub ?? "" }));

  return (
    <section aria-label="Pustaka lagu">
      <Segmented
        size="sm"
        label="Sumber lagu"
        value={tab}
        onChange={setTab}
        className="!bg-white/10"
        options={[
          { value: "temuan", label: `Ditemukan saat scroll ${found.length || ""}`.trim() },
          { value: "rak", label: `Di Rak ${saved.length || ""}`.trim() },
        ]}
      />
      {rows.length ? (
        <ul className="mt-2.5 space-y-1">
          {rows.map(({ k, note }) => {
            const isCurrent = currentId === k.id;
            const queued = queue.includes(k.id);
            return (
              <li key={k.id} {...bind(k.id)} className={cn("group flex cursor-grab select-none items-center gap-2 rounded-2xl p-1.5 pr-2 transition-colors hover:bg-white/[0.06] active:cursor-grabbing", isCurrent && "bg-white/[0.08]")}>
                <span data-grip className="inline-flex h-9 w-5 shrink-0 touch-none items-center justify-center text-white/25 group-hover:text-white/60"><GripVertical className="h-4 w-4" /></span>
                <Thumb karya={k} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{k.title}</p>
                  <p className="truncate text-[11.5px] text-white/50">{findCreator(k.owner)?.name} · {note}</p>
                </div>
                <button type="button" onClick={() => sendTrack(k.id, "play")} aria-label={`Putar ${k.title}`} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"><Play className="h-3.5 w-3.5 fill-current" /></button>
                <button type="button" disabled={isCurrent || queued} onClick={() => sendTrack(k.id, "queue")} aria-label={`Tambah ${k.title} ke antrean`} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-30"><ListPlus className="h-4 w-4" /></button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2.5 rounded-2xl border border-dashed border-white/15 px-3 py-5 text-center text-[12.5px] text-white/45">
          {tab === "temuan" ? "Lagu yang kamu lewati saat scroll akan terkumpul di sini." : "Simpan lagu ke Rak, lalu putar dari sini."}
        </p>
      )}
    </section>
  );
}

/** Muncul saat kartu lagu ditarik dari halaman dan Ruang Dengar tertutup. */
export function DropDock() {
  const dragging = usePlayer((s) => s.dragging);
  const open = usePlayer((s) => s.panelOpen);
  const pathname = usePathname();
  const k = dragging ? getKarya(dragging) : undefined;
  const show = !!k && !open && !pathname.startsWith("/imersif");
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="fixed inset-x-3 bottom-[148px] z-[75] mx-auto max-w-md rounded-[22px] border border-white/10 bg-[#0d0a18]/95 p-3 text-paper shadow-2xl backdrop-blur-xl lg:bottom-24"
          data-theme="dark"
        >
          <p className="truncate px-1 pb-2 text-[12.5px] text-white/60">Menarik <b className="text-white">{k.title}</b></p>
          <div className="grid grid-cols-2 gap-2">
            {([["play", "Putar sekarang", Play], ["queue", "Tambah ke antrean", ListPlus]] as const).map(([kind, label, Icon]) => (
              <DropZone key={kind} kind={kind}>
                {(over) => (
                  <div className={cn("flex h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed text-[13px] font-semibold transition-colors", over ? "border-lavender bg-lavender/20 text-lavender" : "border-white/25 text-white/80")}>
                    <Icon className="h-5 w-5" /> {label}
                  </div>
                )}
              </DropZone>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
