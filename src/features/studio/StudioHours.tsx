"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo } from "react";
import { ArrowLeft, BookOpen, CloudRain, Coffee, MonitorUp, Pause, Play, RotateCcw, Users, Wind } from "lucide-react";
import { isZoneId, STUDIO_ROOMS, sharedCycle } from "@/lib/studio/protocol";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { DaftarSesi } from "./DaftarSesi";
import { Floorplan } from "./Floorplan";
import { formatLeft, phaseLabel, TimerRing, usePresenceCount, useSlowNow } from "./parts";
import { PRESETS, useStudio, type PresetId } from "./store";
import { useTodo } from "./todo";
import { useAmbient, useAmbientEngine, type AmbientKind } from "./useAmbient";
import { useStudioRoom } from "./useStudioRoom";
import { ZONE } from "./zones";
import { ZonePanel, ZoneTabs } from "./ZonePanels";

const SOUNDS: { id: AmbientKind; label: string; icon: typeof CloudRain }[] = [
  { id: "hujan", label: "Hujan", icon: CloudRain },
  { id: "kafe", label: "Kafe", icon: Coffee },
  { id: "kipas", label: "Kipas", icon: Wind },
  { id: "halaman", label: "Halaman", icon: BookOpen },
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
    <div className="relative mt-4">
      <TimerRing progress={1 - left / total} tone={phase} className="h-[220px] w-[220px] xl:h-[240px] xl:w-[240px]" />
      <div className="absolute inset-0 flex flex-col items-center justify-center" role="timer" aria-live="off" aria-label={`Sisa ${Math.floor(left / 60)} menit ${left % 60} detik`}>
        <span className="tabular text-[3.6rem] font-light leading-none tracking-[-0.04em] xl:text-[4rem]">{time}</span>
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
          <button type="button" onClick={leaveShared} className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-5 text-[14px] font-semibold hover:bg-white/10">
            Keluar dari sesi bersama
          </button>
        ) : (
          <>
            <button type="button" onClick={running ? pause : start} className="inline-flex h-11 items-center gap-2 rounded-full bg-lavender px-6 text-[15px] font-semibold text-night">
              {running ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />} {running ? "Jeda" : "Mulai"}
            </button>
            <button type="button" onClick={reset} aria-label="Ulangi" className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 hover:bg-white/10">
              <RotateCcw className="h-4 w-4" />
            </button>
          </>
        )}
        <button type="button" onClick={finish} className="h-11 rounded-full px-4 text-sm font-semibold text-white/60 hover:text-white">
          Selesai
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
        {SOUNDS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => sound.toggle(id)} aria-pressed={sound.kind === id} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] font-semibold transition-colors", sound.kind === id ? "border-lavender bg-lavender/15" : "border-white/12 text-white/70 hover:bg-white/10")}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void openSecondMonitor(() => toast({ title: "Jendela diblokir browser", body: "Izinkan pop-up untuk situs ini, lalu coba lagi." }))}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-2.5 text-[12.5px] font-semibold transition-colors hover:bg-white/15"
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
    <div className="mt-3 flex items-center gap-1" role="group" aria-label="Durasi fokus dan istirahat">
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
      <p className="eyebrow flex items-center gap-2 text-lavender">
        <Users className="h-3.5 w-3.5" /> Sesi bersama
      </p>
      <p className="mt-3 text-[1.2rem] font-medium leading-tight tracking-[-0.02em]">{cycle ? (cycle.phase === "fokus" ? `Fokus, sisa ${formatLeft(cycle.left)}` : `Istirahat, sisa ${formatLeft(cycle.left)}`) : "Menyinkronkan jam"}</p>
      <p className="mt-1 text-[13px] text-white/60">
        25 menit fokus, 5 menit istirahat, serempak setiap jam dan setengah jam. <span className="tabular">{Math.round(total * 0.6)}</span> orang sedang ikut.
      </p>
      {!joined && (
        <button type="button" onClick={joinShared} className="mt-4 h-10 rounded-full bg-lavender px-4 text-sm font-semibold text-night">
          Gabung sesi bersama
        </button>
      )}
    </section>
  );
}

function RoomTabs() {
  const room = useStudio((s) => s.room);
  const setRoom = useStudio((s) => s.setRoom);
  return (
    <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full bg-white/5 p-1" role="group" aria-label="Pilih ruang">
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
      <span>
        <span className="tabular">{label}</span> kreator sedang di sini{live > 1 && <span className="text-[#5fd3a2]"> · {live} tersambung langsung</span>}
      </span>
    </p>
  );
}

function TimerCard() {
  const task = useStudio((s) => s.task);
  const sesi = useStudio((s) => s.sesi);
  const zone = useStudio((s) => s.zone);
  const setTask = useStudio((s) => s.setTask);
  return (
    <section className="flex flex-col items-center rounded-[var(--radius-lg)] border border-white/10 bg-white/[0.03] px-5 pb-5 pt-5 text-center">
      <p className="eyebrow text-lavender">
        Studio Hours · {sesi > 0 ? `${sesi} sesi hari ini` : "Sesi pertama"}
      </p>
      <p className="mt-1 text-[12px] text-white/40">
        Kamu di {ZONE[zone].icon} {ZONE[zone].name}
      </p>
      <Timer />
      <input value={task} onChange={(e) => setTask(e.target.value)} maxLength={80} placeholder="Sedang mengerjakan apa?" aria-label="Sedang mengerjakan" className="mt-5 h-11 w-full rounded-full border border-white/15 bg-white/5 px-5 text-center text-[14.5px] outline-none placeholder:text-white/35 focus:border-lavender" />
      <Presets />
      <Controls />
    </section>
  );
}

/** Tautan undangan (?zona=meeting) langsung menaruhmu di zona itu. */
function useZoneFromUrl() {
  useEffect(() => {
    const z = new URLSearchParams(window.location.search).get("zona");
    if (isZoneId(z)) useStudio.getState().setZone(z);
  }, []);
}

/**
 * Studio Hours: satu lantai virtual untuk berkarya bareng. Denah dengan lima
 * zona (Ruang Kerja, Perpustakaan, Meja Diskusi, Ruang Meeting, Dapur &
 * Teras), timer pribadi atau sesi bersama, dan alat khusus di tiap zona.
 */
export function StudioHours() {
  useStudioRoom();
  useAmbientEngine();
  useZoneFromUrl();
  const ended = useStudio((s) => s.ended);
  const running = useStudio((s) => s.status === "jalan" || s.mode === "bersama");
  const task = useStudio((s) => s.task);
  const sesi = useStudio((s) => s.sesi);
  const restart = useStudio((s) => s.restart);
  const todos = useTodo((s) => s.items);
  const finished = useMemo(() => todos.filter((t) => t.finished), [todos]);

  return (
    <div data-theme="dark" className="relative min-h-dvh overflow-x-hidden bg-night text-paper">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[320px] h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(107,53,255,0.42),transparent_62%)] will-change-transform motion-safe:animate-[orb-drift_30s_ease-in-out_infinite]" style={{ opacity: running ? 1 : 0.6, transition: "opacity 2s" }} />
      <header className="relative flex flex-wrap items-center justify-between gap-3 p-5 sm:px-8 sm:py-6">
        <Link href="/beranda" className="inline-flex h-10 items-center gap-2 rounded-full bg-white/5 px-3.5 text-sm font-semibold hover:bg-white/10">
          <ArrowLeft className="h-4 w-4" /> Keluar
        </Link>
        <RoomTabs />
        <PresenceLabel />
      </header>

      <AnimatePresence mode="wait">
        {ended ? (
          <motion.div key="end" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative mx-auto flex max-w-lg flex-col items-center px-6 pt-20 text-center">
            <p className="font-display text-5xl font-light">Sesi bagus.</p>
            <p className="mt-3 text-lg text-white/60">{sesi > 0 ? `${sesi} sesi hari ini. Sampai besok.` : "Sampai besok."}</p>
            {finished.length > 0 && (
              <ul className="mt-8 w-full space-y-1.5 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-left text-[14px]">
                <li className="eyebrow text-[#5fd3a2]">Beres hari ini</li>
                {finished.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3">
                    <span className="truncate">✓ {t.text}</span>
                    <span className="tabular shrink-0 text-[12px] text-white/45">{t.spent} sesi</span>
                  </li>
                ))}
              </ul>
            )}
            {task && <p className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-[15px]">Catatanmu &ldquo;{task}&rdquo; bisa jadi entri Jejak.</p>}
            <div className="mt-8 flex gap-2">
              <Link href="/buat" className="inline-flex h-11 items-center rounded-full bg-lavender px-5 text-sm font-semibold text-night">
                Jadikan Jejak
              </Link>
              <button type="button" onClick={restart} className="h-11 rounded-full border border-white/20 px-5 text-sm font-semibold">
                Satu sesi lagi
              </button>
            </div>
            <p className="mt-10 text-[13px] text-white/40">Tidak ada rekomendasi untuk terus scrolling. Itu disengaja.</p>
          </motion.div>
        ) : (
          <motion.main key="studio" id="konten" className="relative mx-auto max-w-[1360px] px-4 pb-20 sm:px-6 lg:px-8">
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[minmax(0,1fr)_350px]">
              <div className="order-2 min-w-0 lg:order-1">
                <Floorplan />
                <ZoneTabs />
                <p className="mt-2 px-1 text-[12px] text-white/35">Klik zona di denah untuk berjalan ke sana. Klik meja bundar untuk duduk di topik itu.</p>
              </div>
              <div className="order-1 space-y-4 lg:order-2">
                <TimerCard />
                <DaftarSesi />
                <SharedSession />
              </div>
            </div>
            <ZonePanel />
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}
