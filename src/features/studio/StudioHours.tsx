"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CloudRain, Coffee, MonitorUp, Pause, Play, RotateCcw, Send, Users, Wind } from "lucide-react";
import { STUDIO_ROOMS, sharedCycle } from "@/lib/studio/protocol";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { Desk, formatLeft, phaseLabel, TimerRing, usePresenceCount, useSeats, useSlowNow } from "./parts";
import { recentNews } from "./residents";
import { PRESETS, useStudio, type PresetId } from "./store";
import { useAmbient, type AmbientKind } from "./useAmbient";
import { myPeerId, sendChat, useStudioRoom } from "./useStudioRoom";

const SOUNDS: { id: AmbientKind; label: string; icon: typeof CloudRain }[] = [
  { id: "hujan", label: "Hujan", icon: CloudRain },
  { id: "kafe", label: "Kafe", icon: Coffee },
  { id: "kipas", label: "Kipas", icon: Wind },
];

interface ScreenDetails {
  screens: { isPrimary: boolean; availLeft: number; availTop: number; availWidth: number; availHeight: number }[];
  currentScreen: unknown;
}

/** Buka di layar lain bila browser mengizinkan; bila tidak, jendela biasa yang bisa diseret. */
async function openSecondMonitor(onBlocked: () => void) {
  let features = "popup,width=1280,height=760";
  try {
    const w = window as unknown as { getScreenDetails?: () => Promise<ScreenDetails> };
    if (w.getScreenDetails) {
      const d = await w.getScreenDetails();
      const other = d.screens.find((s) => s !== d.currentScreen && !s.isPrimary) ?? d.screens.find((s) => s !== d.currentScreen);
      if (other) features = `popup,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`;
    }
  } catch {}
  if (!window.open("/studio-hours/monitor", "zavora-monitor", features)) onBlocked();
}

function Timer() {
  const left = useStudio((s) => s.left);
  const total = useStudio((s) => s.total);
  const phase = useStudio((s) => s.phase);
  const status = useStudio((s) => s.status);
  const mode = useStudio((s) => s.mode);
  const time = formatLeft(left);
  useEffect(() => {
    const title = document.title;
    return () => {
      document.title = title;
    };
  }, []);
  useEffect(() => {
    if (status === "jalan" || mode === "bersama") document.title = `${time} · ${phase === "fokus" ? "Fokus" : "Istirahat"}`;
  }, [time, status, phase, mode]);
  return (
    <div className="relative mt-6">
      <TimerRing progress={1 - left / total} tone={phase} className="h-[260px] w-[260px] sm:h-[320px] sm:w-[320px]" />
      <div className="absolute inset-0 flex flex-col items-center justify-center" role="timer" aria-live="off" aria-label={`Sisa ${Math.floor(left / 60)} menit ${left % 60} detik`}>
        <span className="tabular font-light tracking-[-0.04em] text-[4.5rem] leading-none sm:text-[5.5rem]">{time}</span>
        <span className="mt-2 text-[13px] text-white/50">{phaseLabel(status, phase, mode)}</span>
      </div>
    </div>
  );
}

function Controls() {
  const status = useStudio((s) => s.status);
  const mode = useStudio((s) => s.mode);
  const { start, pause, reset, finish, leaveShared } = useStudio.getState();
  const running = status === "jalan";
  const sound = useAmbient();
  const toast = useUI((s) => s.toast);
  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {mode === "bersama" ? (
          <button type="button" onClick={leaveShared} className="inline-flex h-12 items-center gap-2 rounded-full border border-white/20 px-6 text-[15px] font-semibold hover:bg-white/10">Keluar dari sesi bersama</button>
        ) : (
          <>
            <button type="button" onClick={running ? pause : start} className="inline-flex h-12 items-center gap-2 rounded-full bg-lavender px-6 text-[15px] font-semibold text-night">
              {running ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />} {running ? "Jeda" : "Mulai"}
            </button>
            <button type="button" onClick={reset} aria-label="Ulangi" className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/15 hover:bg-white/10"><RotateCcw className="h-4 w-4" /></button>
          </>
        )}
        <button type="button" onClick={finish} className="h-12 rounded-full px-4 text-sm font-semibold text-white/60 hover:text-white">Selesai</button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
        {SOUNDS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => sound.toggle(id)} aria-pressed={sound.kind === id} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors", sound.kind === id ? "border-lavender bg-lavender/15" : "border-white/12 text-white/70 hover:bg-white/10")}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void openSecondMonitor(() => toast({ title: "Jendela diblokir browser", body: "Izinkan pop-up untuk situs ini, lalu coba lagi." }))}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[13px] font-semibold transition-colors hover:bg-white/15"
        >
          <MonitorUp className="h-3.5 w-3.5" /> Monitor kedua
        </button>
      </div>
    </>
  );
}

function Presets() {
  const preset = useStudio((s) => s.preset);
  const mode = useStudio((s) => s.mode);
  const status = useStudio((s) => s.status);
  const setPreset = useStudio((s) => s.setPreset);
  if (mode === "bersama") return null;
  return (
    <div className="mt-4 flex items-center gap-1" role="group" aria-label="Durasi fokus dan istirahat">
      {(Object.keys(PRESETS) as PresetId[]).map((p) => (
        <button key={p} type="button" disabled={status === "jalan"} onClick={() => setPreset(p)} aria-pressed={preset === p} className={cn("tabular h-8 rounded-full px-3 text-[12.5px] font-semibold transition-colors disabled:opacity-40", preset === p ? "bg-white/15 text-white" : "text-white/50 hover:text-white")}>
          {PRESETS[p].label}
        </button>
      ))}
    </div>
  );
}

/** Sesi bersama mengikuti jam dinding: tidak perlu undangan, cukup bergabung. */
function SharedSession() {
  const mode = useStudio((s) => s.mode);
  const serverOffset = useStudio((s) => s.serverOffset);
  const joinShared = useStudio((s) => s.joinShared);
  const room = useStudio((s) => s.room);
  const now = useSlowNow(1000);
  const { total } = usePresenceCount(room);
  const cycle = now == null ? null : sharedCycle(now + serverOffset);
  const joined = mode === "bersama";
  return (
    <section className={cn("rounded-[var(--radius-lg)] border p-5 transition-colors", joined ? "border-lavender/40 bg-lavender/10" : "border-white/10 bg-white/[0.03]")}>
      <p className="eyebrow flex items-center gap-2 text-lavender"><Users className="h-3.5 w-3.5" /> Sesi bersama</p>
      <p className="mt-3 text-[1.35rem] font-medium leading-tight tracking-[-0.02em]">{cycle ? (cycle.phase === "fokus" ? `Fokus, sisa ${formatLeft(cycle.left)}` : `Istirahat, sisa ${formatLeft(cycle.left)}`) : "Menyinkronkan jam"}</p>
      <p className="mt-1 text-[13.5px] text-white/60">25 menit fokus, 5 menit istirahat, serempak setiap jam dan setengah jam. <span className="tabular">{Math.round(total * 0.6)}</span> orang sedang ikut.</p>
      {!joined && (
        <button type="button" onClick={joinShared} className="mt-4 h-10 rounded-full bg-lavender px-4 text-sm font-semibold text-night">Gabung sesi bersama</button>
      )}
    </section>
  );
}

function BreakChat() {
  const events = useStudio((s) => s.events);
  const status = useStudio((s) => s.status);
  const phase = useStudio((s) => s.phase);
  const mode = useStudio((s) => s.mode);
  const online = useStudio((s) => s.online);
  const room = useStudio((s) => s.room);
  const now = useSlowNow(30_000);
  const focusing = (mode === "bersama" || status === "jalan") && phase === "fokus";
  const [text, setText] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const me = typeof window === "undefined" ? "" : myPeerId();
  const chats = useMemo(() => events.filter((e) => e.kind === "obrol").slice(-20), [events]);
  const waves = useMemo(() => events.filter((e) => e.kind === "sapa" && e.to === me).slice(-3), [events, me]);
  const news = useMemo(() => (now == null ? [] : recentNews(room, now, 4)), [room, now]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [chats.length]);
  return (
    <section className="flex min-h-[260px] flex-col rounded-[var(--radius-lg)] border border-white/10 bg-white/[0.03] p-5">
      <p className="eyebrow text-white/40">Obrolan ruang</p>
      <ul ref={list} className="mt-3 flex-1 space-y-2 overflow-y-auto text-[13.5px]">
        {waves.map((e) => <li key={e.seq} className="text-lavender">{e.fromName} menyapamu 👋</li>)}
        {news.map((n) => <li key={n.id} className="text-white/40">{n.text} <span className="tabular text-white/25">· {n.minutes} mnt lalu</span></li>)}
        {chats.map((e) => <li key={e.seq}><b className="font-semibold text-white/85">{e.from === me ? "Kamu" : e.fromName}</b> <span className="text-white/70">{e.text}</span></li>)}
      </ul>
      {focusing ? (
        <p className="mt-3 rounded-xl bg-white/5 px-3 py-2.5 text-[12.5px] text-white/50">Obrolan dibuka saat istirahat. Sekarang, sapa saja dari meja mereka.</p>
      ) : (
        <form
          className="mt-3 flex items-center gap-2 rounded-full border border-white/15 p-1 pl-3.5 focus-within:border-lavender"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            sendChat(text.trim());
            setText("");
          }}
        >
          <label htmlFor="obrol" className="sr-only">Tulis pesan untuk ruang</label>
          <input id="obrol" value={text} onChange={(e) => setText(e.target.value)} maxLength={140} placeholder={online ? "Cerita sedikit, sambil regangkan bahu" : "Menyambung ke ruang"} className="h-8 min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-white/35" />
          <button type="submit" aria-label="Kirim pesan" disabled={!text.trim()} className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-lavender text-night disabled:opacity-30"><Send className="h-3.5 w-3.5" /></button>
        </form>
      )}
    </section>
  );
}

function Floor() {
  const room = useStudio((s) => s.room);
  const now = useSlowNow();
  const seats = useSeats(room, now);
  const lit = seats.filter((s) => s.focus).length;
  return (
    <section className="mt-12">
      <p className="eyebrow flex items-center justify-between text-white/40">
        <span>Meja-meja yang menyala</span>
        <span className="tabular normal-case tracking-normal">{lit} dari {seats.length} sedang fokus</span>
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {seats.map((s) => <Desk key={s.id} seat={s} />)}
      </ul>
    </section>
  );
}

function RoomTabs() {
  const room = useStudio((s) => s.room);
  const setRoom = useStudio((s) => s.setRoom);
  return (
    <div className="flex items-center gap-1 overflow-x-auto rounded-full bg-white/5 p-1 no-scrollbar" role="group" aria-label="Pilih ruang">
      {STUDIO_ROOMS.map((r) => (
        <button key={r.id} type="button" title={r.note} aria-pressed={room === r.id} onClick={() => setRoom(r.id)} className={cn("h-8 shrink-0 rounded-full px-3 text-[12.5px] font-semibold transition-colors", room === r.id ? "bg-white/15 text-white" : "text-white/55 hover:text-white")}>
          {r.name}
        </button>
      ))}
    </div>
  );
}

function PresenceLabel() {
  const room = useStudio((s) => s.room);
  const { label, live } = usePresenceCount(room);
  return (
    <p className="flex items-center gap-2 text-[13px] text-white/60">
      <span className="h-2 w-2 rounded-full bg-[#5fd3a2] motion-safe:animate-[pulse-dot_2s_infinite]" />
      <span><span className="tabular">{label}</span> kreator sedang di sini{live > 1 && <span className="text-[#5fd3a2]"> · {live} tersambung langsung</span>}</span>
    </p>
  );
}

/** Studio Hours: timer pribadi atau sesi bersama, di satu ruangan dengan kreator lain. */
export function StudioHours() {
  useStudioRoom();
  const ended = useStudio((s) => s.ended);
  const running = useStudio((s) => s.status === "jalan" || s.mode === "bersama");
  const task = useStudio((s) => s.task);
  const sesi = useStudio((s) => s.sesi);
  const setTask = useStudio((s) => s.setTask);
  const restart = useStudio((s) => s.restart);

  return (
    <div data-theme="dark" className="relative min-h-dvh overflow-x-hidden bg-night text-paper">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[320px] h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(107,53,255,0.42),transparent_62%)] will-change-transform motion-safe:animate-[orb-drift_30s_ease-in-out_infinite]" style={{ opacity: running ? 1 : 0.6, transition: "opacity 2s" }} />
      <header className="relative flex flex-wrap items-center justify-between gap-3 p-5 sm:p-8">
        <Link href="/beranda" className="inline-flex h-10 items-center gap-2 rounded-full bg-white/5 px-3.5 text-sm font-semibold hover:bg-white/10"><ArrowLeft className="h-4 w-4" /> Keluar</Link>
        <RoomTabs />
        <PresenceLabel />
      </header>

      <AnimatePresence mode="wait">
        {ended ? (
          <motion.div key="end" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative mx-auto flex max-w-lg flex-col items-center px-6 pt-20 text-center">
            <p className="font-display text-5xl font-light">Sesi bagus.</p>
            <p className="mt-3 text-lg text-white/60">{sesi > 0 ? `${sesi} sesi hari ini. Sampai besok.` : "Sampai besok."}</p>
            {task && <p className="mt-8 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-[15px]">Catatanmu &ldquo;{task}&rdquo; bisa jadi entri Jejak.</p>}
            <div className="mt-8 flex gap-2">
              <Link href="/buat" className="inline-flex h-11 items-center rounded-full bg-lavender px-5 text-sm font-semibold text-night">Jadikan Jejak</Link>
              <button type="button" onClick={restart} className="h-11 rounded-full border border-white/20 px-5 text-sm font-semibold">Satu sesi lagi</button>
            </div>
            <p className="mt-10 text-[13px] text-white/40">Tidak ada rekomendasi untuk terus scrolling. Itu disengaja.</p>
          </motion.div>
        ) : (
          <motion.main key="timer" id="konten" className="relative mx-auto max-w-6xl px-6 pb-16">
            <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="flex flex-col items-center pt-2 text-center sm:pt-6">
                <p className="eyebrow text-lavender">Studio Hours · {sesi > 0 ? `${sesi} sesi hari ini` : "Sesi pertama"}</p>
                <Timer />
                <input value={task} onChange={(e) => setTask(e.target.value)} maxLength={80} placeholder="Sedang mengerjakan apa?" aria-label="Sedang mengerjakan" className="mt-8 h-12 w-full max-w-sm rounded-full border border-white/15 bg-white/5 px-5 text-center text-[15px] outline-none placeholder:text-white/35 focus:border-lavender" />
                <Presets />
                <Controls />
              </div>
              <div className="space-y-4">
                <SharedSession />
                <BreakChat />
              </div>
            </div>
            <Floor />
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}
