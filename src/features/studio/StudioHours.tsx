"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CloudRain, Pause, Play, RotateCcw } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { findCreator } from "@/lib/data/creators";
import { cn } from "@/lib/utils";

const DESKS = [
  ["dita", "mixing track 3 EP Senja", true],
  ["raka", "line art Gadis Payung v2", true],
  ["bima", "bug pintu kamar 13", true],
  ["laras", "bab 2 Stasiun Tugu", false],
  ["nadia.arsitek", "detail kisi kayu", true],
  ["galih", "storyboard bab 5", true],
  ["sekar", "nglowong motif kawung", false],
  ["yoga.dev", "sinkron offline", true],
] as const;

/** Studio Hours (plan/06 §7.8): Dark Zavora, satu orb, timer di tengah, tanpa feed & notifikasi. */
export function StudioHours() {
  const FOCUS = 25 * 60;
  const [left, setLeft] = useState(FOCUS);
  const [running, setRunning] = useState(false);
  const [task, setTask] = useState("");
  const [rain, setRain] = useState(false);
  const [ended, setEnded] = useState(false);
  const rainRef = useRef<{ ctx: AudioContext; src: AudioBufferSourceNode } | null>(null);

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setLeft((l) => (l <= 1 ? (setRunning(false), 0) : l - 1)), 1000);
    return () => window.clearInterval(t);
  }, [running]);

  // Ambient hujan prosedural (bukan musik AI)
  useEffect(() => {
    if (!rain) {
      rainRef.current?.src.stop();
      void rainRef.current?.ctx.close();
      rainRef.current = null;
      return;
    }
    const ctx = new AudioContext();
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.2 + (Math.random() < 0.0006 ? (Math.random() - 0.5) * 0.6 : 0);
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.value = 0.35;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
    rainRef.current = { ctx, src };
    return () => {
      src.stop();
      void ctx.close();
    };
  }, [rain]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const progress = 1 - left / FOCUS;

  return (
    <div data-theme="dark" className="relative min-h-dvh overflow-hidden bg-night text-paper">
      <div aria-hidden className="absolute left-1/2 top-1/3 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(107,53,255,0.42),transparent_62%)] blur-3xl motion-safe:animate-[orb-drift_30s_ease-in-out_infinite]" style={{ opacity: running ? 1 : 0.6, transition: "opacity 2s" }} />
      <header className="relative flex items-center justify-between p-5 sm:p-8">
        <Link href="/beranda" className="inline-flex h-10 items-center gap-2 rounded-full bg-white/5 px-3.5 text-sm font-semibold hover:bg-white/10"><ArrowLeft className="h-4 w-4" /> Keluar</Link>
        <p className="flex items-center gap-2 text-[13px] text-white/60"><span className="h-2 w-2 rounded-full bg-[#5fd3a2] motion-safe:animate-[pulse-dot_2s_infinite]" /> <span className="tabular">214</span> kreator sedang di sini</p>
      </header>

      <AnimatePresence mode="wait">
        {ended ? (
          <motion.div key="end" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative mx-auto flex max-w-lg flex-col items-center px-6 pt-20 text-center">
            <p className="font-display text-5xl font-light">Sesi bagus.</p>
            <p className="mt-3 text-lg text-white/60">Sampai besok.</p>
            {task && <p className="mt-8 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-[15px]">Catatanmu &ldquo;{task}&rdquo; bisa jadi entri Jejak.</p>}
            <div className="mt-8 flex gap-2">
              <Link href="/buat" className="inline-flex h-11 items-center rounded-full bg-lavender px-5 text-sm font-semibold text-night">Jadikan Jejak</Link>
              <button type="button" onClick={() => { setEnded(false); setLeft(FOCUS); }} className="h-11 rounded-full border border-white/20 px-5 text-sm font-semibold">Satu sesi lagi</button>
            </div>
            <p className="mt-10 text-[13px] text-white/40">Tidak ada rekomendasi untuk terus scrolling. Itu disengaja.</p>
          </motion.div>
        ) : (
          <motion.main key="timer" id="konten" className="relative mx-auto max-w-5xl px-6 pb-16">
            <div className="flex flex-col items-center pt-6 text-center sm:pt-12">
              <p className="eyebrow text-lavender">Studio Hours · Fokus</p>
              <div className="relative mt-6">
                <svg viewBox="0 0 200 200" className="h-[260px] w-[260px] -rotate-90 sm:h-[320px] sm:w-[320px]" aria-hidden>
                  <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
                  <circle cx="100" cy="100" r="92" fill="none" stroke="#c9b8ff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={2 * Math.PI * 92} strokeDashoffset={2 * Math.PI * 92 * (1 - progress)} style={{ transition: "stroke-dashoffset 1s linear" }} />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center" role="timer" aria-live="off" aria-label={`Sisa ${mm} menit ${ss} detik`}>
                  <span className="tabular font-light tracking-[-0.04em] text-[4.5rem] leading-none sm:text-[5.5rem]">{mm}:{ss}</span>
                  <span className="mt-2 text-[13px] text-white/50">{running ? "fokus" : left === FOCUS ? "siap" : "jeda"}</span>
                </div>
              </div>
              <input value={task} onChange={(e) => setTask(e.target.value)} placeholder="Sedang mengerjakan apa?" aria-label="Sedang mengerjakan" className="mt-8 h-12 w-full max-w-sm rounded-full border border-white/15 bg-white/5 px-5 text-center text-[15px] outline-none placeholder:text-white/35 focus:border-lavender" />
              <div className="mt-5 flex items-center gap-2">
                <button type="button" onClick={() => setRunning((r) => !r)} className="inline-flex h-12 items-center gap-2 rounded-full bg-lavender px-6 text-[15px] font-semibold text-night">
                  {running ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />} {running ? "Jeda" : "Mulai"}
                </button>
                <button type="button" onClick={() => { setRunning(false); setLeft(FOCUS); }} aria-label="Ulangi" className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/15 hover:bg-white/10"><RotateCcw className="h-4 w-4" /></button>
                <button type="button" onClick={() => setRain((r) => !r)} aria-pressed={rain} className={cn("inline-flex h-12 items-center gap-2 rounded-full border px-4 text-sm font-semibold", rain ? "border-lavender bg-lavender/15" : "border-white/15 hover:bg-white/10")}><CloudRain className="h-4 w-4" /> Hujan</button>
                <button type="button" onClick={() => { setRunning(false); setEnded(true); }} className="h-12 rounded-full px-4 text-sm font-semibold text-white/60 hover:text-white">Selesai</button>
              </div>
            </div>

            <section className="mt-16">
              <p className="eyebrow text-white/40">Meja-meja yang menyala</p>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {DESKS.map(([h, t, focus]) => (
                  <li key={h} className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.03] p-3.5">
                    <span className="relative">
                      <Avatar handle={h} size={34} />
                      <span className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-night", focus ? "bg-lavender shadow-[0_0_10px_#c9b8ff]" : "bg-white/30")} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold">{findCreator(h)?.name.split(" ")[0]}</span>
                      <span className="block truncate text-[12px] text-white/50">{focus ? t : "istirahat"}</span>
                    </span>
                  </li>
                ))}
                {task && (
                  <li className="flex items-center gap-3 rounded-2xl border border-lavender/40 bg-lavender/10 p-3.5">
                    <Avatar handle="kamu" size={34} />
                    <span className="min-w-0"><span className="block text-[13.5px] font-semibold">Kamu</span><span className="block truncate text-[12px] text-white/60">{task}</span></span>
                  </li>
                )}
              </ul>
            </section>
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}
