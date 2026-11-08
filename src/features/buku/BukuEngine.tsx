"use client";

import Link from "next/link";
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Columns2, LayoutGrid, MessageSquare, RectangleVertical, Rows3, X } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { ComicPage } from "@/components/art/Comic";
import { Avatar } from "@/components/ui/primitives";
import { findCreator } from "@/lib/data/creators";
import type { Karya } from "@/lib/core/types";
import { useJevContext, type BukuHandlers } from "@/features/jev/store";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { cn, prefersReducedMotion } from "@/lib/utils";

/**
 * Engine Buku (plan/16 §4). Tier tinggi di produksi memakai page curl shader
 * WebGL; di sini tier "sedang": CSS 3D dengan lembar yang benar-benar bisa
 * ditarik (drag), bayangan lipatan, dan ketebalan tepi yang berubah sesuai
 * progres. Mode: spread, tunggal (HP), vertikal (webtoon).
 */

type Mode = "spread" | "tunggal" | "vertikal";

const SEED_COMMENTS: Record<number, { author: string; body: string }[]> = {
  3: [
    { author: "raka", body: "Panel kedua ini timing-nya pas banget, aku ketawa." },
    { author: "laras", body: "Dialog Ibu Kos bikin merinding sekaligus lucu." },
  ],
  9: [{ author: "dita", body: "Halaman pembuka bab 2 paling kusuka. Komposisinya berani." }],
  14: [{ author: "nadia", body: "Coba beri ruang napas di panel terakhir, terasa sesak." }],
};

function Page({ karya: k, index, className }: { karya: Karya; index: number; className?: string }) {
  if (index < 0 || index > (k.book?.pages ?? 0)) return <div className={cn("h-full w-full bg-[#f4f2ee]", className)} />;
  if (k.id === "b-zine-hujan") {
    if (index === 0)
      return (
        <div className={cn("relative h-full w-full overflow-hidden bg-[#f4f2ee]", className)} style={{ containerType: "inline-size" }}>
          <Artwork scene="rain-city" seed={120} palette={k.palette} ratio={2 / 3} fit="cover" stage={0.5} className="h-full w-full" />
          <p className="absolute inset-x-0 top-[10%] text-center font-display text-[12cqw] font-black leading-none text-[#12131a]">Kota yang Hujan</p>
          <p className="absolute inset-x-0 bottom-[6%] text-center text-[3.5cqw] font-bold uppercase tracking-[0.3em] text-[#12131a]">zine · raka</p>
        </div>
      );
    return (
      <div className={cn("relative h-full w-full bg-[#f4f2ee] p-[7%]", className)} style={{ containerType: "inline-size" }}>
        <Artwork scene={(["rain-city", "night-window", "street", "cat"] as const)[index % 4]} seed={120 + index} palette={["#f4f2ee", "#2a2a2a", "#555", "#999", "#12131a"]} ratio={0.8} stage={0.5} fit="cover" className="h-[70%] w-full" />
        <p className="mt-[5%] font-display text-[4.2cqw] leading-snug text-[#12131a]">{["Hujan pertama selalu turun di Braga.", "Lampu jalan menyala lebih awal.", "Kami berteduh di emperan yang sama.", "Kota ini lebih jujur saat basah."][index % 4]}</p>
        <span className="tabular absolute bottom-[3%] left-1/2 -translate-x-1/2 text-[2.6cqw] text-[#71737d]">{index}</span>
      </div>
    );
  }
  return <ComicPage page={index} seed={k.art.seed} palette={["#fbfaf7", "#2a2a2a", "#555", "#999", "#12131a"]} title={k.title} className={className} />;
}

export function BukuEngine({ karya: k }: { karya: Karya }) {
  const book = k.book!;
  const N = book.pages; // indeks halaman 0..N (0 = sampul)
  const maxSpread = Math.ceil(N / 2);
  const [mode, setMode] = useState<Mode>("spread");
  const [spread, setSpread] = useState(0);
  const [single, setSingle] = useState(0);
  const [flip, setFlip] = useState<null | "fwd" | "back">(null);
  const [opened, setOpened] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [grid, setGrid] = useState(false);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const angle = useMotionValue(0);
  const [size, setSize] = useState({ pw: 300, ph: 450 });
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; dir: "fwd" | "back"; w: number } | null>(null);

  // ukuran halaman responsif
  useEffect(() => {
    const fit = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isPhone = vw < 760;
      if (isPhone) setMode((m) => (m === "spread" ? "tunggal" : m));
      const spreadMode = !isPhone;
      const pw = Math.floor(Math.min(spreadMode ? (vw - 120) / 2 : vw - 40, ((vh - 190) * 2) / 3));
      setSize({ pw, ph: Math.floor((pw * 3) / 2) });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // pembukaan: buku terbang ke kamera lalu sampul terbuka — kecuali pembaca
  // sudah membalik sendiri lebih dulu (jangan sampai satu spread terlewat).
  const latest = useRef({ goForward: () => {}, atStart: true });
  useEffect(() => {
    const t = window.setTimeout(() => setOpened(true), 50);
    const t2 = window.setTimeout(() => latest.current.atStart && latest.current.goForward(), prefersReducedMotion() ? 200 : 1300);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pageNow = mode === "spread" ? Math.max(1, spread * 2 - 1) : single;

  const goForward = useCallback(() => {
    if (flip) return;
    if (mode === "spread") {
      if (spread >= maxSpread) return;
      setFlip("fwd");
      angle.set(0);
      animate(angle, -180, { duration: prefersReducedMotion() ? 0.01 : 0.85, ease: [0.3, 0, 0.15, 1], onComplete: () => { setSpread((s) => s + 1); setFlip(null); angle.set(0); } });
    } else if (mode === "tunggal") {
      if (single >= N) return;
      setFlip("fwd");
      angle.set(0);
      animate(angle, -180, { duration: 0.7, ease: [0.3, 0, 0.15, 1], onComplete: () => { setSingle((s) => s + 1); setFlip(null); angle.set(0); } });
    }
  }, [flip, mode, spread, maxSpread, single, N, angle]);
  latest.current = { goForward, atStart: spread === 0 && single === 0 && !flip };

  const goBack = useCallback(() => {
    if (flip) return;
    if (mode === "spread") {
      if (spread <= 0) return;
      setFlip("back");
      angle.set(-180);
      animate(angle, 0, { duration: prefersReducedMotion() ? 0.01 : 0.85, ease: [0.3, 0, 0.15, 1], onComplete: () => { setSpread((s) => s - 1); setFlip(null); angle.set(0); } });
    } else if (mode === "tunggal" && single > 0) setSingle((s) => s - 1);
  }, [flip, mode, spread, single, angle]);

  const jumpToPage = useCallback(
    (p: number) => {
      const page = Math.max(0, Math.min(N, p));
      setSpread(Math.ceil(page / 2));
      setSingle(page);
      if (mode === "vertikal") document.getElementById(`hal-${page}`)?.scrollIntoView({ behavior: "smooth" });
    },
    [N, mode],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") (book.direction === "rtl" ? goBack : goForward)();
      if (e.key === "ArrowLeft") (book.direction === "rtl" ? goForward : goBack)();
      if (e.key === "Escape") setZoom(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goForward, goBack, book.direction]);

  // Konteks Jev: bab & halaman yang benar-benar ada
  const handlersRef = useRef<BukuHandlers>(null!);
  handlersRef.current = {
    "buku.goToChapter": (s) => jumpToPage(book.chapters[s.chapter - 1]?.start ?? 1),
    "buku.goToPage": (s) => jumpToPage(s.page),
    "buku.setMode": (s) => setMode(s.mode),
  };
  const stable = useMemo<BukuHandlers>(
    () => ({
      "buku.goToChapter": (s) => handlersRef.current["buku.goToChapter"](s),
      "buku.goToPage": (s) => handlersRef.current["buku.goToPage"](s),
      "buku.setMode": (s) => handlersRef.current["buku.setMode"](s),
    }),
    [],
  );
  useJevContext({ kind: "buku", chapters: book.chapters.length, pages: N, title: k.title }, { buku: stable });

  // ── drag lembar ────────────────────────────────────────────────
  const onPointerDown = (e: React.PointerEvent) => {
    if (flip || mode === "vertikal" || zoom) return;
    const r = stageRef.current!.getBoundingClientRect();
    const x = e.clientX - r.left;
    const half = mode === "spread" ? r.width / 2 : 0;
    const dir = x > half ? "fwd" : "back";
    if (dir === "fwd" && ((mode === "spread" && spread >= maxSpread) || (mode === "tunggal" && single >= N))) return;
    if (dir === "back" && ((mode === "spread" && spread <= 0) || mode === "tunggal")) return;
    drag.current = { x: e.clientX, dir, w: mode === "spread" ? r.width / 2 : r.width };
    setFlip(dir);
    angle.set(dir === "fwd" ? 0 : -180);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const p = Math.max(0, Math.min(1, d.dir === "fwd" ? -dx / (d.w * 1.6) : dx / (d.w * 1.6)));
    angle.set(d.dir === "fwd" ? -180 * p : -180 + 180 * p);
  };
  const onPointerUp = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const a = angle.get();
    const progress = d.dir === "fwd" ? -a / 180 : (a + 180) / 180;
    const complete = progress > 0.3 || progress < 0.02;
    if (progress < 0.02) {
      // ketukan biasa → balik penuh
      setFlip(null);
      angle.set(0);
      (d.dir === "fwd" ? goForward : goBack)();
      return;
    }
    const target = complete ? (d.dir === "fwd" ? -180 : 0) : d.dir === "fwd" ? 0 : -180;
    animate(angle, target, {
      duration: 0.45,
      ease: [0.2, 0, 0, 1],
      onComplete: () => {
        if (complete) {
          if (mode === "spread") setSpread((s) => s + (d.dir === "fwd" ? 1 : -1));
          else setSingle((s) => s + 1);
        }
        setFlip(null);
        angle.set(0);
      },
    });
  };

  // shading lipatan
  const shade = useTransform(angle, (a) => Math.sin((Math.abs(a) * Math.PI) / 180) * 0.45);
  const lift = useTransform(angle, (a) => `${Math.sin((Math.abs(a) * Math.PI) / 180) * 18}px`);
  const [shadeV, setShadeV] = useState(0);
  useMotionValueEvent(shade, "change", setShadeV);

  const { pw, ph } = size;
  const leftOf = (s: number) => (s === 0 ? -1 : s * 2 - 1);
  const rightOf = (s: number) => (s === 0 ? 0 : s * 2);
  const readFrac = mode === "spread" ? spread / maxSpread : single / N;
  const comments = SEED_COMMENTS[pageNow] ?? SEED_COMMENTS[pageNow + 1] ?? [];

  // Lembar yang sedang dibalik
  const sheetFront = mode === "spread" ? (flip === "fwd" ? rightOf(spread) : rightOf(spread - 1)) : single;
  const sheetBack = mode === "spread" ? (flip === "fwd" ? leftOf(spread + 1) : leftOf(spread)) : -1;
  const staticLeft = mode === "spread" ? (flip === "back" ? leftOf(spread - 1) : leftOf(spread)) : -1;
  const staticRight = mode === "spread" ? (flip === "fwd" ? rightOf(spread + 1) : rightOf(spread)) : flip === "fwd" ? single + 1 : single;
  const closed = mode === "spread" && spread === 0 && !flip;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[#0e0a18] text-paper" data-theme="dark">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_45%,rgba(255,214,170,0.13),transparent_70%),radial-gradient(40%_40%_at_80%_10%,rgba(107,53,255,0.18),transparent_70%)]" />

      {/* bilah atas */}
      <header className="relative z-10 flex h-16 items-center gap-3 px-4 sm:px-6">
        <Link href={`/k/${k.id}`} className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-white/80 hover:bg-white/10">
          <ArrowLeft className="h-4 w-4" /> Keluar
        </Link>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold">{k.title} <span className="font-normal text-white/50">· {book.chapters.findLast((c) => c.start <= Math.max(1, pageNow))?.title ?? book.chapters[0].title}</span></p>
          <p className="truncate text-[12px] text-white/45">@{k.owner} · {book.cover} · {N} halaman</p>
        </div>
        <div className="ml-auto flex items-center gap-1 rounded-full bg-white/5 p-1">
          {([
            ["spread", Columns2, "Spread"],
            ["tunggal", RectangleVertical, "Tunggal"],
            ["vertikal", Rows3, "Vertikal"],
          ] as const).map(([m, Icon, label]) => (
            <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} title={label} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold", mode === m ? "bg-white text-night" : "text-white/70 hover:text-white")}>
              <Icon className="h-4 w-4" /> <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setGrid(true)} aria-label="Semua halaman" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white/70 hover:bg-white/10"><LayoutGrid className="h-4 w-4" /></button>
      </header>

      {/* panggung */}
      {mode === "vertikal" ? (
        <div className="relative z-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[620px] space-y-0 py-6">
            {Array.from({ length: N + 1 }, (_, i) => (
              <div key={i} id={`hal-${i}`} className="aspect-[2/3] w-full shadow-[0_0_0_1px_rgba(0,0,0,0.3)]">
                <Page karya={k} index={i} />
              </div>
            ))}
            <p className="py-10 text-center text-white/50">Akhir bab · Kamu sudah membaca semuanya ✓</p>
          </div>
        </div>
      ) : (
        <div className="relative flex flex-1 items-center justify-center [perspective:2200px]">
          <motion.div
            initial={{ scale: 0.55, rotateX: 38, y: 120, opacity: 0 }}
            animate={opened ? { scale: zoom ? 1.8 : 1, rotateX: 0, y: 0, opacity: 1 } : {}}
            transition={{ duration: zoom ? 0.5 : 1.1, ease: [0.3, 0, 0, 1] }}
            style={{ transformOrigin: zoom ? `${zoom.x}px ${zoom.y}px` : "center", transformStyle: "preserve-3d" }}
          >
            <motion.div
              ref={stageRef}
              data-spread={mode === "spread" ? spread : single}
              className="relative touch-none select-none [transform-style:preserve-3d]"
              style={{ width: mode === "spread" ? pw * 2 : pw, height: ph }}
              animate={{ x: closed ? -pw / 2 : 0 }}
              transition={{ duration: 0.85, ease: [0.3, 0, 0.15, 1] }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onDoubleClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setZoom((z) => (z ? null : { x: e.clientX - r.left, y: e.clientY - r.top }));
              }}
            >
              {/* bayangan buku di meja */}
              <div className="absolute -inset-x-6 -bottom-8 h-10 rounded-[50%] bg-black/60 blur-2xl" />

              {mode === "spread" && (
                <>
                  {/* ketebalan tepi kiri & kanan berubah sesuai progres */}
                  {!closed && <div className="absolute -left-[6px] top-[3px] bottom-[3px] bg-[repeating-linear-gradient(90deg,#d8d2c6_0_1px,#f4f2ee_1px_2px)]" style={{ width: Math.max(2, readFrac * 10) }} />}
                  <div className="absolute -right-[6px] top-[3px] bottom-[3px] bg-[repeating-linear-gradient(90deg,#f4f2ee_0_1px,#d8d2c6_1px_2px)]" style={{ width: Math.max(2, (1 - readFrac) * 10) }} />
                  {/* halaman kiri statis */}
                  {staticLeft >= 0 && (
                    <div className="absolute left-0 top-0 overflow-hidden rounded-l-[3px]" style={{ width: pw, height: ph }}>
                      <Page karya={k} index={staticLeft} />
                      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-black/30 to-transparent" />
                    </div>
                  )}
                  {/* halaman kanan statis (di bawah lembar) */}
                  {staticRight <= N && (
                    <div className="absolute right-0 top-0 overflow-hidden rounded-r-[3px]" style={{ width: pw, height: ph }}>
                      <Page karya={k} index={staticRight} />
                      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-black/30 to-transparent" />
                      {flip && <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: shadeV * 0.6 }} />}
                    </div>
                  )}
                  {/* lembar yang dibalik */}
                  {flip && (
                    <motion.div className="absolute right-0 top-0 [transform-style:preserve-3d]" style={{ width: pw, height: ph, rotateY: angle, transformOrigin: "left center", z: lift }}>
                      <div className="absolute inset-0 overflow-hidden rounded-r-[3px] [backface-visibility:hidden]">
                        <Page karya={k} index={sheetFront} />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/0 via-black/0 to-black" style={{ opacity: shadeV }} />
                      </div>
                      <div className="absolute inset-0 overflow-hidden rounded-l-[3px] [backface-visibility:hidden] [transform:rotateY(180deg)]">
                        <Page karya={k} index={sheetBack} />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/0 to-black" style={{ opacity: shadeV * 0.8 }} />
                      </div>
                    </motion.div>
                  )}
                  {/* lipatan tengah */}
                  {!closed && <div className="pointer-events-none absolute inset-y-0 left-1/2 w-10 -translate-x-1/2 bg-[linear-gradient(90deg,transparent,rgba(0,0,0,0.25)_45%,rgba(0,0,0,0.35)_50%,rgba(0,0,0,0.25)_55%,transparent)]" />}
                  {/* petunjuk sudut */}
                  {!flip && spread < maxSpread && <div className="pointer-events-none absolute bottom-0 right-0 h-10 w-10 bg-[linear-gradient(135deg,transparent_50%,rgba(0,0,0,0.15)_50%,#e9e4dc_55%,#fff_100%)] opacity-80" />}
                </>
              )}

              {mode === "tunggal" && (
                <div className="absolute inset-0 overflow-hidden rounded-[3px]">
                  <div className="absolute inset-0"><Page karya={k} index={staticRight} /></div>
                  {flip && (
                    <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateY: angle, transformOrigin: "left center" }}>
                      <div className="absolute inset-0 [backface-visibility:hidden]">
                        <Page karya={k} index={sheetFront} />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-transparent to-black" style={{ opacity: shadeV }} />
                      </div>
                    </motion.div>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>

          <button type="button" onClick={book.direction === "rtl" ? goForward : goBack} aria-label="Halaman sebelumnya" className="absolute left-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/5 text-white/70 hover:bg-white/15 sm:flex"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={book.direction === "rtl" ? goBack : goForward} aria-label="Halaman berikutnya" className="absolute right-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/5 text-white/70 hover:bg-white/15 sm:flex"><ChevronRight className="h-5 w-5" /></button>
        </div>
      )}

      {/* bilah bawah */}
      {mode !== "vertikal" && (
        <footer className="relative z-10 px-4 pb-5 sm:px-8">
          <div className="mx-auto flex max-w-3xl items-center gap-4">
            <input
              type="range"
              min={0}
              max={mode === "spread" ? maxSpread : N}
              value={mode === "spread" ? spread : single}
              onChange={(e) => (mode === "spread" ? setSpread(+e.target.value) : setSingle(+e.target.value))}
              aria-label="Posisi halaman"
              className="flex-1 accent-[#c9b8ff]"
            />
            <span className="tabular w-16 text-right font-mono text-[13px] text-white/70">{pageNow}/{N}</span>
          </div>
          <div className="mx-auto mt-2 flex max-w-3xl items-center justify-between text-[12.5px] text-white/55">
            <button type="button" onClick={() => setDrawer(true)} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 hover:bg-white/10 hover:text-white">
              <MessageSquare className="h-4 w-4" /> {comments.length} komentar di halaman ini
            </button>
            <span className="hidden sm:inline">Tarik sudut halaman · ←/→ · klik ganda untuk zoom</span>
          </div>
        </footer>
      )}

      <AnimatePresence>
        {drawer && <CommentDrawer page={pageNow} comments={comments} onClose={() => setDrawer(false)} karya={k} />}
        {grid && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 overflow-y-auto bg-[#0e0a18]/95 p-6 backdrop-blur">
            <div className="mx-auto flex max-w-5xl items-center justify-between">
              <p className="font-semibold">Semua halaman</p>
              <button type="button" onClick={() => setGrid(false)} aria-label="Tutup" className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"><X className="h-5 w-5" /></button>
            </div>
            {book.chapters.map((c, ci) => {
              const end = book.chapters[ci + 1]?.start ?? N + 1;
              return (
                <div key={c.title} className="mx-auto mt-6 max-w-5xl">
                  <p className="eyebrow text-lavender">{c.title}</p>
                  <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-8">
                    {Array.from({ length: end - c.start }, (_, j) => c.start + j).map((p) => (
                      <button key={p} type="button" onClick={() => { jumpToPage(p); setGrid(false); }} className={cn("aspect-[2/3] overflow-hidden rounded-sm ring-2 transition", p === pageNow ? "ring-lavender" : "ring-transparent hover:ring-white/30")}>
                        <Page karya={k} index={p} />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CommentDrawer({ page, comments, onClose, karya: k }: { page: number; comments: { author: string; body: string }[]; onClose: () => void; karya: Karya }) {
  const [mine, setMine] = useState<string[]>([]);
  const [v, setV] = useState("");
  const run = useAuthAction();
  const user = useSession((s) => s.user);
  return (
    <motion.aside initial={{ x: 380 }} animate={{ x: 0 }} exit={{ x: 380 }} transition={{ type: "spring", stiffness: 320, damping: 34 }} className="absolute inset-y-0 right-0 z-30 flex w-full max-w-sm flex-col border-l border-white/10 bg-[#120d22]">
      <div className="flex items-center justify-between p-5">
        <p className="font-semibold">Komentar berjangkar · hal. {page}</p>
        <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"><X className="h-4 w-4" /></button>
      </div>
      <ul className="flex-1 space-y-4 overflow-y-auto px-5">
        {comments.length === 0 && mine.length === 0 && <li className="text-[14px] text-white/50">Belum ada komentar di halaman ini. Jadilah yang pertama, {findCreator(k.owner)?.name.split(" ")[0]} akan melihat persis halaman mana yang kamu maksud.</li>}
        {[...comments, ...mine.map((b) => ({ author: "kamu", body: b }))].map((c, i) => (
          <li key={i} className="flex gap-3">
            <Avatar handle={c.author} size={30} />
            <div>
              <p className="text-[13px] font-semibold">{c.author === "kamu" ? (user?.name ?? "Kamu") : findCreator(c.author)?.name}</p>
              <p className="text-[14px] text-white/80">{c.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!v.trim()) return;
          run({ type: "komentar", karyaId: k.id, to: findCreator(k.owner)?.name ?? "", body: v }, () => {
            setMine((m) => [...m, v]);
            setV("");
          });
        }}
        className="flex gap-2 border-t border-white/10 p-4"
      >
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder={`Komentar untuk halaman ${page}…`} aria-label="Komentar" className="h-10 flex-1 rounded-full bg-white/10 px-4 text-[14px] outline-none placeholder:text-white/40 focus:bg-white/15" />
        <button type="submit" className="h-10 rounded-full bg-lavender px-4 text-sm font-semibold text-night">Kirim</button>
      </form>
    </motion.aside>
  );
}
