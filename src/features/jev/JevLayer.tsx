"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Mic, Pause, Play, Sparkles, Undo2, X } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { Avatar, Kbd } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { karya } from "@/lib/data/karya";
import { findCreator } from "@/lib/data/creators";
import { useAuthAction } from "@/lib/stores/intent";
import { useUI } from "@/lib/stores/ui";
import { cn, prefersReducedMotion } from "@/lib/utils";
import { validatePlan, type Plan } from "./actions";
import { exploreHref, runPlan } from "./executor";
import { fastPath } from "./parser";
import { useJev } from "./store";

const EXAMPLES = [
  "aku mau lihat-lihat rumah",
  "putar lagu yang cocok buat kerja",
  "komik lokal yang lucu",
  "ini tempat apa sih?",
  "yang lebih gelap",
  "mode malam",
];

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number } }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

/**
 * Jev: pemandu yang menjawab dengan menggerakkan web (plan/17).
 * Tidak ada balon chat. Titik cahaya meluncur ke elemen yang ia tekan,
 * subtitle satu baris, chip saran, dan Jejak Jev yang bisa di-undo.
 */
export function JevLayer() {
  const router = useRouter();
  const pathname = usePathname();
  const { open, status, say, suggestions, trail, setOpen, spotlight, walk, draft } = useJev();
  const [value, setValue] = useState("");
  const [example, setExample] = useState(0);
  const [cursor, setCursor] = useState<{ x: number; y: number; visible: boolean; ripple: number }>({ x: 0, y: 0, visible: false, ripple: 0 });
  const dotRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const [voiceLevel, setVoiceLevel] = useState(0);
  const immersive = pathname.startsWith("/imersif");

  // ⌘K / Ctrl+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useJev.getState().open);
      }
      if (e.key === "Escape" && useJev.getState().open) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  useEffect(() => {
    const t = window.setInterval(() => setExample((e) => (e + 1) % EXAMPLES.length), 3200);
    return () => window.clearInterval(t);
  }, []);

  // Kamu selalu pegang kemudi: input manual membatalkan langkah berikutnya.
  useEffect(() => {
    const cancel = (e: Event) => {
      if (useJev.getState().status !== "acting") return;
      const target = e.target as HTMLElement;
      if (target.closest("[data-jev-ui]")) return;
      abortRef.current?.abort();
      useJev.setState({ status: "done", say: "Dihentikan. Kamu yang pegang kemudi.", spotlight: null });
      setCursor((c) => ({ ...c, visible: false }));
    };
    window.addEventListener("pointerdown", cancel, true);
    window.addEventListener("wheel", cancel, { passive: true, capture: true });
    return () => {
      window.removeEventListener("pointerdown", cancel, true);
      window.removeEventListener("wheel", cancel, true);
    };
  }, []);

  const flyTo = useCallback(async (elementId: string, signal: AbortSignal) => {
    const el = document.querySelector<HTMLElement>(`[data-jev="${elementId}"]`);
    if (!el || signal.aborted) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight) return false;
    const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const d = dotRef.current?.getBoundingClientRect();
    const from = d ? { x: d.left + d.width / 2, y: d.top + d.height / 2 } : { x: window.innerWidth - 40, y: window.innerHeight - 40 };
    if (prefersReducedMotion()) {
      setCursor({ x: to.x, y: to.y, visible: true, ripple: Date.now() });
      await new Promise((res) => setTimeout(res, 200));
      return true;
    }
    const ctrl = { x: (from.x + to.x) / 2 + (to.y - from.y) * 0.25, y: Math.min(from.y, to.y) - 120 };
    const dur = Math.min(900, 420 + Math.hypot(to.x - from.x, to.y - from.y) * 0.5);
    const start = performance.now();
    await new Promise<void>((res) => {
      const tick = (now: number) => {
        if (signal.aborted) return res();
        const t = Math.min(1, (now - start) / dur);
        const e = 1 - Math.pow(1 - t, 3);
        const x = (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * ctrl.x + e * e * to.x;
        const y = (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * ctrl.y + e * e * to.y;
        setCursor((c) => ({ ...c, x, y, visible: true }));
        if (t < 1) requestAnimationFrame(tick);
        else res();
      };
      requestAnimationFrame(tick);
    });
    setCursor((c) => ({ ...c, ripple: Date.now() }));
    el.animate?.([{ filter: "brightness(1)" }, { filter: "brightness(1.12)" }, { filter: "brightness(1)" }], { duration: 420 });
    await new Promise((res) => setTimeout(res, 260));
    return true;
  }, []);

  const execute = useCallback(
    async (utterance: string) => {
      const text = utterance.trim();
      if (!text) return;
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      useJev.setState({ status: "thinking", say: null, suggestions: [] });
      const ctx = useJev.getState().context;

      let plan: Plan | null = fastPath(text, ctx, window.location.pathname);
      if (!plan) {
        try {
          const res = await fetch("/api/jev", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ utterance: text, context: ctx, route: window.location.pathname }),
            signal: ac.signal,
          });
          if (res.ok) {
            const raw = await res.json();
            const v = validatePlan(raw, ctx);
            if (v.ok) plan = v.plan;
          }
        } catch {}
      }
      // Fallback aman: buka hasil pencarian dengan kueri asli.
      if (!plan) {
        plan = {
          say: `Mencari "${text}" di Jelajah.`,
          steps: [{ action: "explore.open", filters: { query: text.slice(0, 80), sort: "terbaru" } }],
          suggestions: [{ label: "Tur Zavora", utterance: "ini tempat apa?" }],
        };
      }
      const v = validatePlan(plan, ctx);
      if (!v.ok) {
        useJev.setState({ status: "done", say: "Jev belum bisa melakukan itu." });
        return;
      }
      setValue("");
      await runPlan(v.plan, {
        push: (h) => router.push(h),
        location: () => window.location.pathname + window.location.search,
        cursor: { flyTo },
        signal: ac.signal,
      });
      setTimeout(() => setCursor((c) => ({ ...c, visible: false })), 500);
      const live = document.getElementById("jev-live");
      if (live) live.textContent = v.plan.say;
    },
    [router, flyTo],
  );

  // Komponen lain bisa meminta Jev menjalankan ucapan (mis. tombol "Lihat cara kerjanya").
  useEffect(() => {
    const onRun = (e: Event) => execute((e as CustomEvent<string>).detail);
    window.addEventListener("jev:run", onRun);
    return () => window.removeEventListener("jev:run", onRun);
  }, [execute]);

  const startVoice = () => {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Rec = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Rec) {
      useUI.getState().toast({ title: "Input suara belum didukung peramban ini", body: "Coba Chrome di Android atau desktop." });
      return;
    }
    const rec = new Rec();
    rec.lang = "id-ID";
    rec.interimResults = true;
    let finalText = "";
    rec.onresult = (e) => {
      const parts: string[] = [];
      for (let i = 0; i < e.results.length; i++) parts.push(e.results[i][0].transcript);
      finalText = parts.join(" ");
      setValue(finalText);
      setVoiceLevel(Math.min(1, finalText.length / 30));
    };
    rec.onend = () => {
      useJev.setState({ status: "idle" });
      setVoiceLevel(0);
      if (finalText) execute(finalText);
    };
    rec.onerror = () => useJev.setState({ status: "idle" });
    recRef.current = rec;
    setOpen(true);
    useJev.setState({ status: "listening" });
    rec.start();
  };

  const undoLast = () => {
    const last = useJev.getState().trail.at(-1);
    last?.undo?.();
    useJev.setState((s) => ({ trail: s.trail.slice(0, -1), say: last ? `Dibatalkan: ${last.label}` : null }));
  };

  const showSubtitle = (status === "done" && say) || status === "thinking" || status === "listening";

  return (
    <div data-jev-ui>
      <div id="jev-live" className="sr-only" aria-live="polite" />

      {/* Kursor cahaya Jev */}
      <AnimatePresence>
        {cursor.visible && (
          <motion.div
            className="pointer-events-none fixed left-0 top-0 z-[95]"
            style={{ x: cursor.x - 9, y: cursor.y - 9 }}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.4 }}
          >
            <span className="block h-[18px] w-[18px] rounded-full bg-lavender shadow-[0_0_24px_8px_rgba(201,184,255,0.7),0_0_2px_1px_#fff_inset]" />
            <span key={cursor.ripple} className="absolute inset-0 rounded-full border-2 border-lavender motion-safe:animate-[ripple_0.7s_ease-out_forwards]" />
          </motion.div>
        )}
      </AnimatePresence>

      <SpotlightRing spotlight={spotlight} />

      {/* Bilah Jev */}
      <AnimatePresence>
        {(open || showSubtitle || trail.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="fixed inset-x-3 bottom-[148px] z-[70] mx-auto flex max-w-xl flex-col items-stretch gap-2 lg:bottom-24"
          >
            {trail.length > 0 && (
              <div className="glass flex items-center gap-1.5 overflow-x-auto rounded-full border border-line px-2 py-1.5 no-scrollbar">
                <span className="pl-1 text-faint" aria-hidden>⟲</span>
                {trail.map((t, i) => (
                  <span key={t.id} className="flex shrink-0 items-center gap-1.5">
                    {i > 0 && <span className="text-faint">›</span>}
                    <span className="rounded-full bg-tint px-2.5 py-1 text-[12px] font-semibold text-accent-soft-fg">
                      {t.label}
                      {t.detail && <span className="font-medium opacity-75">: {t.detail}</span>}
                    </span>
                  </span>
                ))}
                <span className="ml-auto flex shrink-0 items-center gap-1 pl-2">
                  <button type="button" onClick={undoLast} className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[12px] font-semibold text-muted hover:bg-sunken hover:text-ink">
                    <Undo2 className="h-3.5 w-3.5" /> Undo
                  </button>
                  <button type="button" aria-label="Bersihkan jejak Jev" onClick={() => useJev.getState().clearTrail()} className="inline-flex h-7 w-7 items-center justify-center rounded-full text-faint hover:bg-sunken hover:text-ink">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
            )}

            {showSubtitle && (
              <div className="flex flex-wrap items-center justify-center gap-2 px-2">
                <p className="glass rounded-full border border-line px-4 py-2 text-center text-[13.5px] font-medium text-ink shadow-md">
                  {status === "thinking" ? "Jev sedang menyusun langkah…" : status === "listening" ? (value || "Mendengarkan…") : say}
                </p>
                {status === "done" &&
                  suggestions.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => execute(s.utterance)}
                      className="glass rounded-full border border-accent/30 px-3 py-1.5 text-[12.5px] font-semibold text-accent-soft-fg transition-colors hover:bg-tint"
                    >
                      {s.label}
                    </button>
                  ))}
              </div>
            )}

            {open && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  execute(value);
                }}
                className="glass flex items-center gap-2 rounded-full border border-line p-1.5 pl-4 shadow-lg"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                <label htmlFor="jev-input" className="sr-only">
                  Minta Jev
                </label>
                <input
                  id="jev-input"
                  ref={inputRef}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={`Coba: "${EXAMPLES[example]}"`}
                  autoComplete="off"
                  className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
                />
                <span className="hidden items-center gap-1 sm:flex">
                  <Kbd>Esc</Kbd>
                </span>
                <button
                  type="button"
                  onClick={startVoice}
                  aria-label="Bicara ke Jev"
                  className={cn("relative inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-ink", status === "listening" && "bg-tint text-accent")}
                >
                  {status === "listening" && <span className="absolute inset-0 rounded-full border-2 border-accent motion-safe:animate-[ripple_1.2s_ease-out_infinite]" style={{ opacity: 0.4 + voiceLevel * 0.6 }} />}
                  <Mic className="h-4 w-4" />
                </button>
                <button type="submit" aria-label="Jalankan" disabled={!value.trim()} className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent text-on-accent transition-opacity disabled:opacity-40">
                  <ArrowUp className="h-4 w-4" />
                </button>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Titik cahaya Jev */}
      <button
        ref={dotRef}
        type="button"
        onClick={() => setOpen(!open)}
        onContextMenu={(e) => {
          e.preventDefault();
          startVoice();
        }}
        aria-label={open ? "Tutup Jev" : "Buka Jev (Ctrl+K)"}
        title="Jev · Ctrl+K · klik kanan untuk bicara"
        className={cn(
          "group fixed bottom-[84px] right-4 z-[71] flex h-12 w-12 items-center justify-center rounded-full lg:bottom-6 lg:right-6",
          immersive && "bottom-6",
        )}
      >
        <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(201,184,255,0.5),transparent_70%)] motion-safe:animate-[breathe_6s_ease-in-out_infinite]" />
        <motion.span
          className="relative block rounded-full bg-gradient-to-br from-white via-lavender to-purple shadow-[0_0_20px_4px_rgba(160,130,255,0.55)]"
          animate={
            status === "thinking"
              ? { width: 26, height: 12, rotate: [0, 180, 360] }
              : status === "acting"
                ? { width: 10, height: 10, opacity: 0.5 }
                : { width: 16, height: 16, rotate: 0, opacity: 1 }
          }
          transition={status === "thinking" ? { rotate: { repeat: Infinity, duration: 1.6, ease: "linear" } } : { type: "spring", stiffness: 300, damping: 20 }}
        />
      </button>

      {walk && <WalkOverlay ids={walk.ids} secondsEach={walk.secondsEach} onClose={() => useJev.setState({ walk: null })} />}
      <DraftCrewSheet draft={draft} />
    </div>
  );
}

function SpotlightRing({ spotlight }: { spotlight: { elementId: string; caption: string } | null }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!spotlight) return setRect(null);
    let raf = 0;
    const loop = () => {
      const el = document.querySelector(`[data-jev="${spotlight.elementId}"]`);
      setRect(el ? el.getBoundingClientRect() : null);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [spotlight]);
  return (
    <AnimatePresence>
      {spotlight && rect && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none fixed inset-0 z-[66]">
          <div
            className="absolute rounded-[22px] border-2 border-accent shadow-[0_0_0_9999px_rgba(8,6,15,0.35),0_0_40px_rgba(201,184,255,0.6)] transition-all duration-300"
            style={{ left: rect.left - 8, top: rect.top - 8, width: rect.width + 16, height: rect.height + 16 }}
          />
          <div
            className="absolute max-w-xs rounded-xl bg-ink px-3.5 py-2.5 text-[13.5px] font-medium text-bg shadow-lg"
            style={{
              left: Math.max(12, Math.min(window.innerWidth - 300, rect.left)),
              top: rect.bottom + 18 > window.innerHeight - 80 ? rect.top - 64 : rect.bottom + 18,
            }}
          >
            {spotlight.caption}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Jalan-jalan Jev: slideshow terpandu yang punya akhir (time well spent). */
function WalkOverlay({ ids, secondsEach, onClose }: { ids: string[]; secondsEach: number; onClose: () => void }) {
  const items = useMemo(() => ids.map((id) => karya.find((k) => k.id === id)).filter((k): k is NonNullable<typeof k> => !!k), [ids]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const run = useAuthAction();
  const done = i >= items.length;

  useEffect(() => {
    if (paused || done) return;
    const t = window.setTimeout(() => setI((x) => x + 1), secondsEach * 1000);
    return () => window.clearTimeout(t);
  }, [i, paused, done, secondsEach]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((x) => Math.min(items.length, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
      if (e.key === " ") setPaused((p) => !p);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items.length, onClose]);

  const k = items[Math.min(i, items.length - 1)];
  const owner = k ? findCreator(k.owner) : null;
  return (
    <div data-jev-ui className="fixed inset-0 z-[85] flex flex-col bg-night text-paper" role="dialog" aria-label="Jalan-jalan Jev">
      <div className="flex gap-1 px-4 pt-4">
        {items.map((_, j) => (
          <span key={j} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/15">
            <span
              className="block h-full bg-lavender"
              style={{
                width: j < i ? "100%" : j === i && !done ? "100%" : "0%",
                transition: j === i && !paused ? `width ${secondsEach}s linear` : "none",
              }}
            />
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between px-4 py-3 text-sm text-white/60">
        <span>Jalan-jalan Jev · {Math.min(i + 1, items.length)}/{items.length}</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Lanjut" : "Jeda"} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10">
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
          <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="relative flex flex-1 items-center justify-center px-6 pb-6" onClick={() => setPaused((p) => !p)}>
        <AnimatePresence mode="wait">
          {!done && k ? (
            <motion.figure
              key={k.id}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.02 }}
              transition={{ duration: 0.7, ease: [0.3, 0, 0, 1] }}
              className="flex h-full max-h-[78dvh] w-full flex-col items-center"
            >
              <div className="flex min-h-0 flex-1 items-center justify-center">
                <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={k.art.ratio} className="max-h-full max-w-full rounded-sm shadow-[0_30px_80px_rgba(0,0,0,0.6)]" title={k.title} />
              </div>
              <figcaption className="mt-5 flex items-center gap-3">
                <Avatar handle={k.owner} size={32} />
                <span>
                  <span className="block font-display text-lg">{k.title}</span>
                  <span className="text-sm text-white/60">
                    {owner?.name} · {owner?.city}
                  </span>
                </span>
              </figcaption>
            </motion.figure>
          ) : (
            <motion.div key="end" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-sm text-center" onClick={(e) => e.stopPropagation()}>
              <p className="font-display text-3xl">Itu tadi {items.length} karya.</p>
              <p className="mt-2 text-white/60">Simpan ke Rak supaya bisa dilihat lagi nanti?</p>
              <div className="mt-6 flex justify-center gap-2">
                <Button
                  onClick={() => {
                    run({ type: "simpan-rak", karyaId: items[0].id, title: `${items.length} karya pilihan Jev` });
                    onClose();
                  }}
                >
                  Simpan ke Rak
                </Button>
                <Button variant="outline" className="border-white/20 text-paper hover:bg-white/10" onClick={onClose}>
                  Selesai
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function DraftCrewSheet({ draft }: { draft: { title: string; roles: string[] } | null }) {
  const run = useAuthAction();
  const close = () => useJev.setState({ draft: null });
  return (
    <Sheet open={!!draft} onClose={close} label="Draf Crew dari Jev">
      {draft && (
        <div className="p-6 sm:p-7">
          <p className="eyebrow text-accent">Draf dari Jev · belum dipublikasikan</p>
          <h2 className="mt-3 heading-2">{draft.title}</h2>
          <p className="mt-1 text-sm text-muted">Jev menyiapkan slot peran. Kamu yang memutuskan.</p>
          <div className="relative mx-auto my-6 flex h-52 w-52 items-center justify-center">
            <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full text-lavender" aria-hidden>
              <ellipse cx="100" cy="100" rx="92" ry="52" fill="none" stroke="currentColor" strokeDasharray="3 5" transform="rotate(-27 100 100)" />
              <ellipse cx="100" cy="100" rx="92" ry="52" fill="none" stroke="currentColor" strokeDasharray="3 5" transform="rotate(27 100 100)" opacity=".5" />
            </svg>
            <span className="rounded-full bg-tint px-3 py-1.5 text-center text-xs font-semibold text-accent-soft-fg">{draft.title}</span>
            {draft.roles.map((r, i) => {
              const a = (i / draft.roles.length) * Math.PI * 2 - Math.PI / 2;
              return (
                <motion.span
                  key={r}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1 + i * 0.08 }}
                  className="absolute rounded-full border border-dashed border-accent bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-accent"
                  style={{ left: `calc(50% + ${Math.cos(a) * 92}px)`, top: `calc(50% + ${Math.sin(a) * 78}px)`, transform: "translate(-50%,-50%)" }}
                >
                  {r}
                </motion.span>
              );
            })}
          </div>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                close();
                run({ type: "aku-juga-mau", id: `draft-${draft.title}`, title: draft.title }, () =>
                  useUI.getState().toast({ title: "Draf Crew tersimpan ✓", body: "Lengkapi tenggat dan komitmen sebelum dipublikasikan.", tone: "success", action: { label: "Buka Crew", href: "/crew" } }),
                );
              }}
            >
              Simpan draf
            </Button>
            <Button variant="outline" onClick={close}>
              Buang
            </Button>
          </div>
          <p className="mt-4 text-center text-xs text-muted">
            Jev tidak bisa memposting sendiri. Aksi menulis selalu butuh konfirmasimu. <Link href="/piagam-ai" className="quiet-link text-accent">Piagam AI</Link>
          </p>
        </div>
      )}
    </Sheet>
  );
}

export { exploreHref };
