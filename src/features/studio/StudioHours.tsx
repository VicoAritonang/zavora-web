"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Home, Users } from "lucide-react";
import { TurTombol } from "@/components/tur/TurTombol";
import { pathOf, resample } from "@/components/poligon/geometry";
import { isTempatId, jadwalTempat, TEMPAT, type TempatId } from "@/lib/studio/protocol";
import { cn } from "@/lib/utils";
import { Adegan } from "./adegan/Adegan";
import { Air, Kopi, Kutipan, Peregangan, RakBaca, TargetHariIni } from "./alat";
import { DaftarSesi } from "./DaftarSesi";
import { KristalFokus } from "./Kristal";
import { formatLeft, usePresenceCount, useSlowNow } from "./parts";
import { recentNews } from "./residents";
import { tempatTersimpan, useStudio } from "./store";
import { JudulKartu, Kartu, Panggung, useSuasana } from "./suasana/Panggung";
import { SUASANA } from "./suasana/tema";
import { LayarFokus, PipPortal, useLiveFavicon, usePhaseNotifications, usePip, useStudioShortcuts } from "./TabKit";
import { useAmbientEngine } from "./useAmbient";
import { myPeerId, useStudioRoom } from "./useStudioRoom";
import { JadwalTempat, KartuWaktu, type Tools } from "./Waktu";

const RumahHub = dynamic(() => import("./rumah/RumahHub").then((m) => m.RumahHub), { ssr: false });

export type Segmen = "umum" | "rumah";

/** Lambang poligon kecil (dari tema) untuk kartu pilihan tempat. */
export function Lambang({ id, className }: { id: keyof typeof SUASANA; className?: string }) {
  const d = useMemo(() => pathOf(resample(SUASANA[id].lambang())), [id]);
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d={d} fill="currentColor" />
    </svg>
  );
}

function PilihTempat() {
  const tempat = useStudio((s) => s.tempat);
  const mode = useStudio((s) => s.mode);
  const setTempat = useStudio((s) => s.setTempat);
  const now = useSlowNow(5_000);
  const offset = useStudio((s) => s.serverOffset);
  return (
    <div data-tur="pilih-tempat" className="no-scrollbar -mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Pilih tempat">
      {TEMPAT.map((t) => {
        const on = mode === "tempat" && tempat === t.id;
        const s = SUASANA[t.id];
        const j = now == null ? null : jadwalTempat(t.id, now + offset);
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            onClick={() => setTempat(t.id)}
            className={cn("group relative min-w-[176px] flex-1 snap-start overflow-hidden rounded-[16px] border p-3.5 text-left transition-[transform,border-color] duration-300 hover:-translate-y-0.5", on ? "border-transparent" : "border-white/10 bg-black/20 hover:border-white/25")}
          >
            {on && <motion.span layoutId="tempat-aktif" className="absolute inset-0" style={{ background: `linear-gradient(140deg, ${s.bg[1]}, ${s.bg[0]})`, boxShadow: `inset 0 0 0 1.5px ${s.accent}` }} transition={{ type: "spring", stiffness: 300, damping: 32 }} />}
            <span className="relative flex items-start justify-between gap-2">
              <span>
                <span className="block text-[15px] font-semibold" style={on ? { color: s.accent } : undefined}>
                  {t.name}
                </span>
                <span className="tabular mt-0.5 block text-[11px] text-white/50">
                  {t.fokus}/{t.istirahat} · {j ? `${j.phase === "fokus" ? "fokus" : "istirahat"} ${formatLeft(j.left)}` : "…"}
                </span>
              </span>
              <Lambang id={t.id} className={cn("h-9 w-9 shrink-0 transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-110", on ? "" : "text-white/40")} />
            </span>
            <span className="relative mt-2 block text-[12px] leading-snug text-white/55">{t.note}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Kabar tempat: anggukan untukmu dan siapa yang baru datang/pulang. Tanpa obrolan. */
function KabarTempat({ tempat, i }: { tempat: TempatId; i: number }) {
  const events = useStudio((s) => s.events);
  const live = useStudio((s) => s.peers.length);
  const now = useSlowNow(30_000);
  const me = typeof window === "undefined" ? "" : myPeerId();
  const waves = useMemo(() => events.filter((e) => e.kind === "sapa" && e.to === me).slice(-3).reverse(), [events, me]);
  const news = useMemo(() => (now == null ? [] : recentNews(tempat, now, 4)), [tempat, now]);
  return (
    <Kartu i={i}>
      <JudulKartu aside={live > 1 ? `${live} tersambung langsung` : undefined}>Kabar di sini</JudulKartu>
      <ul className="mt-3 space-y-1.5 text-[13px]" aria-live="polite">
        {waves.map((e) => (
          <li key={e.seq} className="sh-aksen">
            {e.fromName} mengangguk padamu 🙂
          </li>
        ))}
        {news.map((n) => (
          <li key={n.id} className="text-white/50">
            {n.text} <span className="tabular text-white/30">· {n.minutes} mnt lalu</span>
          </li>
        ))}
        {!waves.length && !news.length && <li className="text-white/40">Tenang. Semua orang sedang di mejanya.</li>}
      </ul>
      <p className="mt-3 rounded-lg bg-black/20 px-3 py-2 text-[12px] text-white/45">Tidak ada obrolan di tempat umum. Klik orang yang tersambung untuk mengangguk. Mau ngobrol? Ajak teman ke Rumah.</p>
    </Kartu>
  );
}

function AlatTempat({ tempat }: { tempat: TempatId }) {
  switch (tempat) {
    case "perpustakaan":
      return (
        <>
          <RakBaca i={3} />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
            <Kutipan i={4} />
            <Peregangan i={5} />
          </div>
        </>
      );
    case "kafe":
      return (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          <Kopi i={3} />
          <Air i={4} />
          <div className="md:col-span-2">
            <Peregangan i={5} />
          </div>
        </div>
      );
    case "taman":
      return (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          <Peregangan i={3} />
          <div className="space-y-4">
            <Air i={4} />
            <Kutipan i={5} />
          </div>
        </div>
      );
    case "kereta":
      return (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          <TargetHariIni i={3} kereta />
          <div className="space-y-4">
            <Kopi i={4} />
            <Peregangan i={5} />
          </div>
        </div>
      );
  }
}

/** Judul tempat dengan huruf yang jatuh satu per satu, diputar ulang tiap ganti tempat. */
function Salam() {
  const s = useSuasana();
  return (
    <div className="max-w-3xl">
      <p className="eyebrow text-white/50">Studio Hours · tempat umum</p>
      <h1 className="mt-2 font-display text-[clamp(2.6rem,7vw,5rem)] italic leading-[0.92] tracking-[-0.03em]" aria-label={s.nama}>
        {Array.from(s.nama).map((ch, n) => (
          <motion.span key={`${s.id}-${n}`} aria-hidden className="inline-block" style={{ color: n % 3 === 1 ? s.accent : undefined }} initial={{ opacity: 0, y: 34, rotate: -8, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, rotate: 0, filter: "blur(0px)" }} transition={{ delay: 0.35 + n * 0.04, type: "spring", stiffness: 170, damping: 15 }}>
            {ch === " " ? "\u00a0" : ch}
          </motion.span>
        ))}
      </h1>
      <motion.p key={s.id} className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/70" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
        {s.salam}
      </motion.p>
    </div>
  );
}

function TempatUmum({ tools }: { tools: Tools }) {
  const tempat = useStudio((s) => s.tempat);
  const room = useStudio((s) => s.room);
  return (
    <>
      <PilihTempat />
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <Salam />
        <span className="rounded-full border px-3 py-1 text-[12px] font-semibold sh-aksen" style={{ borderColor: "color-mix(in srgb, var(--sh-accent) 40%, transparent)" }}>
          {SUASANA[tempat].aturan}
        </span>
      </div>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* HP: timer → denah & alat → daftar sesi. Desktop: denah di kiri, timer dan daftar sesi di kanan. */}
        <div data-tur="waktu" className="lg:col-start-2 lg:row-start-1">
          <KartuWaktu tools={tools} i={1} />
        </div>
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <div data-tur="adegan">
            <Adegan room={room} />
          </div>
          <div data-tur="jadwal">
            <JadwalTempat tempat={tempat} />
          </div>
          <div data-tur="kabar">
            <KabarTempat tempat={tempat} i={2} />
          </div>
          <AlatTempat tempat={tempat} />
        </div>
        <div className="space-y-4 lg:col-start-2 lg:row-start-2">
          <div data-tur="daftar-sesi">
            <DaftarSesi />
          </div>
          <div data-tur="kristal">
            <KristalFokus />
          </div>
        </div>
      </div>
    </>
  );
}

function SegmenSwitch({ segmen, onChange }: { segmen: Segmen; onChange: (s: Segmen) => void }) {
  return (
    <div data-tur="segmen" className="flex items-center gap-1 rounded-full bg-black/30 p-1 backdrop-blur" role="tablist" aria-label="Segmen Studio Hours">
      {([
        ["umum", "Tempat umum", Users],
        ["rumah", "Rumah", Home],
      ] as const).map(([id, label, Icon]) => (
        <button key={id} type="button" role="tab" aria-selected={segmen === id} onClick={() => onChange(id)} className={cn("relative inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors", segmen === id ? "text-[#0b0a10]" : "text-white/65 hover:text-white")}>
          {segmen === id && <motion.span layoutId="segmen" className="absolute inset-0 rounded-full sh-tombol" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
          <Icon className="relative h-4 w-4" />
          <span className="relative">{label}</span>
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
        <span className="tabular">{label}</span> orang di sini{live > 1 && <span className="text-[#5fd3a2]"> · {live} tersambung langsung</span>}
      </span>
    </p>
  );
}

function Selesai() {
  const sesi = useStudio((s) => s.sesi);
  const task = useStudio((s) => s.task);
  const restart = useStudio((s) => s.restart);
  return (
    <motion.div key="end" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative mx-auto flex max-w-lg flex-col items-center px-6 pt-16 text-center">
      <p className="font-display text-5xl font-light">Sesi bagus.</p>
      <p className="mt-3 text-lg text-white/60">{sesi > 0 ? `${sesi} sesi hari ini. Sampai besok.` : "Sampai besok."}</p>
      {task && <p className="mt-6 rounded-md border border-white/10 bg-white/5 px-5 py-4 text-[15px]">Catatanmu &ldquo;{task}&rdquo; bisa jadi entri Jejak.</p>}
      <div className="mt-8 flex gap-2">
        <Link href="/buat" className="inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold sh-tombol">
          Jadikan Jejak
        </Link>
        <button type="button" onClick={restart} className="h-11 rounded-full border border-white/20 px-5 text-sm font-semibold">
          Duduk lagi
        </button>
      </div>
      <p className="mt-10 text-[13px] text-white/40">Tidak ada rekomendasi untuk terus scrolling. Itu disengaja.</p>
    </motion.div>
  );
}

/** Kerangka bersama halaman Studio Hours (tempat umum dan rumah): header, alat tab, dan layar penuh. */
export function useStudioShell() {
  useStudioRoom();
  useAmbientEngine();
  useLiveFavicon();
  usePhaseNotifications();
  const [layar, setLayar] = useState(false);
  const pip = usePip();
  const toggleLayar = useCallback(() => setLayar((v) => !v), []);
  const closeLayar = useCallback(() => setLayar(false), []);
  const openPip = pip.open;
  const togglePip = useCallback(() => void openPip(), [openPip]);
  useStudioShortcuts({ onLayar: toggleLayar, onPip: togglePip });
  const tools: Tools = { onLayar: toggleLayar, onPip: togglePip, pipSupported: pip.supported, pipOpen: !!pip.win };
  const overlays = (
    <>
      <LayarFokus open={layar} onClose={closeLayar} />
      <PipPortal win={pip.win} />
    </>
  );
  return { tools, overlays };
}

/** Segmen dan tempat dari URL (?tempat=kafe, ?segmen=rumah), lalu dari pilihan terakhir di peramban ini. */
function useAwal(setSegmen: (s: Segmen) => void) {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("tempat");
    const st = useStudio.getState();
    if (st.mode === "rumah") st.keluarRumah();
    const awal = isTempatId(t) ? t : tempatTersimpan();
    if (awal) useStudio.getState().setTempat(awal);
    if (q.get("segmen") === "rumah") setSegmen("rumah");
  }, [setSegmen]);
}

/**
 * Studio Hours: belajar dan berkarya bareng. Dua segmen:
 *  - Tempat umum (perpustakaan, kafe, taman, kereta malam): bersama orang
 *    asing, jadwal pomodoro milik tempat, tanpa obrolan.
 *  - Rumah: meja belajar dan meja kerja, undang teman atau terima ketukan
 *    pintu, ada obrolan, timer diatur tuan rumah (lihat rumah/RumahView).
 */
export function StudioHours() {
  const [segmen, setSegmenState] = useState<Segmen>("umum");
  const setSegmen = useCallback((s: Segmen) => {
    setSegmenState(s);
    const url = new URL(window.location.href);
    if (s === "rumah") url.searchParams.set("segmen", "rumah");
    else url.searchParams.delete("segmen");
    window.history.replaceState(null, "", url);
  }, []);
  useAwal(setSegmen);
  const { tools, overlays } = useStudioShell();
  const tempat = useStudio((s) => s.tempat);
  const ended = useStudio((s) => s.ended);
  return (
    <Panggung id={segmen === "rumah" ? "belajar" : tempat}>
      <header className="relative mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-[clamp(22px,6vw,88px)] pb-4 pt-[clamp(54px,7vw,72px)]">
        <Link href="/beranda" className="inline-flex h-10 items-center gap-2 rounded-full bg-black/30 px-3.5 text-sm font-semibold backdrop-blur hover:bg-black/45">
          <ArrowLeft className="h-4 w-4" /> Keluar
        </Link>
        <SegmenSwitch segmen={segmen} onChange={setSegmen} />
        <span className="flex items-center gap-3">
          {segmen === "umum" ? <PresenceLabel /> : <span className="hidden w-[100px] sm:block" />}
          {!ended && <TurTombol key={segmen} id={segmen === "umum" ? "studio-umum" : "studio-rumah"} className="bg-black/30 text-white backdrop-blur" />}
        </span>
      </header>
      <main id="konten" className="relative mx-auto max-w-[1320px] px-[clamp(22px,6vw,88px)] pb-24">
        <AnimatePresence mode="wait">
          {ended ? (
            <Selesai key="selesai" />
          ) : segmen === "umum" ? (
            <motion.div key="umum" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <TempatUmum tools={tools} />
            </motion.div>
          ) : (
            <motion.div key="rumah" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <RumahHub />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      {overlays}
    </Panggung>
  );
}
