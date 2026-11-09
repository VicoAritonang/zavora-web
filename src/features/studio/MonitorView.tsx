"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Pause, Play } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { hashString, cn } from "@/lib/utils";
import { STUDIO_ROOMS } from "@/lib/studio/protocol";
import { formatLeft, phaseLabel, TimerRing, usePresenceCount, useSeats, useSlowNow, WaveFlash, type Seat } from "./parts";
import { recentNews } from "./residents";
import { useStudio } from "./store";
import { sendWave, useStudioRoom } from "./useStudioRoom";

const WINDOWS = 84;

/** Satu jendela = satu kreator. Yang tidak bernama adalah penghuni lain di ruang ini. */
const Window = memo(function Window({ seat, lit, warmth }: { seat?: Seat; lit: boolean; warmth: number }) {
  const waveable = seat?.live && !seat.me;
  const Tag = waveable ? "button" : "div";
  return (
    <Tag
      {...(waveable ? { type: "button" as const, onClick: () => sendWave(seat.id), "aria-label": `Sapa ${seat.name}` } : {})}
      title={seat ? `${seat.name}: ${seat.focus ? seat.task || "sedang fokus" : "istirahat"}` : undefined}
      style={lit && !seat?.me ? { opacity: warmth } : undefined}
      className={cn("studio-window relative aspect-[4/5]", lit && "studio-window-on", seat?.me && "studio-window-me", seat?.live && !seat.me && "studio-window-live")}
    >
      {seat && (
        <span className="absolute inset-x-0 bottom-1.5 flex flex-col items-center">
          <span className="relative">
            <Avatar handle={seat.handle} size={22} />
            <WaveFlash seatId={seat.id} />
          </span>
          <span className="mt-0.5 max-w-full truncate px-1 text-[9.5px] font-semibold text-white/85">{seat.name}</span>
        </span>
      )}
    </Tag>
  );
});

function Building() {
  const room = useStudio((s) => s.room);
  const now = useSlowNow();
  const seats = useSeats(room, now);
  // Posisi kursi diacak sekali per orang supaya orang tidak melompat saat statusnya berubah.
  const grid = useMemo(() => {
    const cells: (Seat | undefined)[] = Array(WINDOWS).fill(undefined);
    for (const s of seats) {
      let i = hashString(s.id) % WINDOWS;
      while (cells[i]) i = (i + 1) % WINDOWS;
      cells[i] = s;
    }
    return cells;
  }, [seats]);
  const slot = now == null ? 0 : Math.floor(now / 240_000);
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(12,minmax(0,1fr))]" aria-label="Jendela kreator yang sedang berkarya">
      {grid.map((seat, i) => (
        <Window key={seat?.id ?? `kosong-${i}`} seat={seat} lit={seat ? seat.focus : (hashString(`${room}${i}`) + slot) % 5 > 1} warmth={seat ? 1 : 0.5 + ((hashString(`${i}`) % 50) / 100)} />
      ))}
    </div>
  );
}

function BigTimer() {
  const left = useStudio((s) => s.left);
  const total = useStudio((s) => s.total);
  const phase = useStudio((s) => s.phase);
  const status = useStudio((s) => s.status);
  const mode = useStudio((s) => s.mode);
  return (
    <div className="relative mx-auto aspect-square w-[min(58vh,86vw)]">
      <TimerRing progress={1 - left / total} tone={phase} className="h-full w-full" />
      <div className="absolute inset-0 flex flex-col items-center justify-center" role="timer" aria-live="off" aria-label={`Sisa ${Math.floor(left / 60)} menit ${left % 60} detik`}>
        <span className="tabular font-light leading-none tracking-[-0.04em] text-[clamp(4.5rem,15vh,11rem)]">{formatLeft(left)}</span>
        <span className="mt-3 text-[clamp(0.9rem,2vh,1.3rem)] text-white/55">{phaseLabel(status, phase, mode)}</span>
      </div>
    </div>
  );
}

function News() {
  const room = useStudio((s) => s.room);
  const now = useSlowNow(30_000);
  const peers = useStudio((s) => s.peers.length);
  const items = useMemo(() => (now == null ? [] : recentNews(room, now, 5)), [room, now]);
  return (
    <ul className="space-y-1.5 text-[clamp(12px,1.5vh,15px)]">
      {peers > 1 && <li className="text-[#5fd3a2]">{peers} orang tersambung langsung di ruang ini</li>}
      {items.map((n) => <li key={n.id} className="truncate text-white/45">{n.text}</li>)}
    </ul>
  );
}

/** Tampilan monitor kedua: jam besar dan gedung penuh jendela kreator lain yang sedang berkarya. */
export function MonitorView() {
  useStudioRoom();
  const task = useStudio((s) => s.task);
  const sesi = useStudio((s) => s.sesi);
  const room = useStudio((s) => s.room);
  const status = useStudio((s) => s.status);
  const mode = useStudio((s) => s.mode);
  const phase = useStudio((s) => s.phase);
  const { start, pause } = useStudio.getState();
  const { label } = usePresenceCount(room);
  const [idle, setIdle] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const roomName = STUDIO_ROOMS.find((r) => r.id === room)?.name;

  // Layar menyala sepanjang sesi; kursor dan kontrol menghilang saat tidak dipakai.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const wake = async () => {
      try {
        const nav = navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
        if (nav.wakeLock && document.visibilityState === "visible") lock = await nav.wakeLock.request("screen");
      } catch {}
    };
    void wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      void lock?.release();
    };
  }, []);

  useEffect(() => {
    let t = 0;
    const wakeUi = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setIdle(true), 3000);
    };
    wakeUi();
    window.addEventListener("pointermove", wakeUi, { passive: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointermove", wakeUi);
    };
  }, []);

  const fullscreen = () => void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key.toLowerCase() === "f") void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen());
      if (e.code === "Space" && useStudio.getState().mode === "sendiri") {
        e.preventDefault();
        const s = useStudio.getState();
        if (s.status === "jalan") s.pause();
        else s.start();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const running = status === "jalan";

  return (
    <div ref={stage} data-theme="dark" className={cn("relative h-dvh overflow-hidden bg-[#06040d] text-paper", idle && "cursor-none")}>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_28%_40%,rgba(107,53,255,0.22),transparent_70%)]" />
      {/* geser sangat pelan: mencegah bekas gambar pada layar yang menyala berjam-jam */}
      <main id="konten" className="studio-drift relative grid h-full grid-rows-[auto_minmax(0,1fr)] gap-6 p-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:grid-rows-1 lg:gap-10 lg:p-10">
        <section className="flex min-h-0 flex-col justify-between text-center">
          <p className="eyebrow text-lavender">{roomName} · <span className="tabular">{label}</span> kreator di sini</p>
          <BigTimer />
          <div>
            <p className="truncate font-display text-[clamp(1.2rem,3vh,2rem)] font-light">{task || (phase === "fokus" ? "Kerjakan satu hal." : "Regangkan bahumu.")}</p>
            <p className="tabular mt-1 text-[13px] text-white/40">{sesi} sesi hari ini</p>
          </div>
        </section>
        <section className="flex min-h-0 flex-col justify-center gap-5 overflow-hidden">
          <Building />
          <News />
        </section>
      </main>
      <div className={cn("absolute bottom-5 right-5 flex items-center gap-2 transition-opacity duration-500", idle ? "pointer-events-none opacity-0" : "opacity-100")}>
        {mode === "sendiri" && (
          <button type="button" onClick={running ? pause : start} className="inline-flex h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-[13px] font-semibold backdrop-blur hover:bg-white/15">
            {running ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />} {running ? "Jeda" : "Mulai"}
          </button>
        )}
        <button type="button" onClick={fullscreen} className="inline-flex h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-[13px] font-semibold backdrop-blur hover:bg-white/15">
          <Maximize2 className="h-3.5 w-3.5" /> Layar penuh
        </button>
      </div>
    </div>
  );
}
