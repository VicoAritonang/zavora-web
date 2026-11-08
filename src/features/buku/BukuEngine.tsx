"use client";

import Link from "next/link";
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Columns2, Keyboard, LayoutGrid, MessageSquare, Music2, Pause, RectangleVertical, Rows3, X } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { ComicPage } from "@/components/art/Comic";
import { Avatar } from "@/components/ui/primitives";
import { findCreator } from "@/lib/data/creators";
import type { Karya } from "@/lib/core/types";
import { useJevContext, type BukuHandlers } from "@/features/jev/store";
import { useAuthAction } from "@/lib/stores/intent";
import { usePlayer } from "@/lib/stores/player";
import { useSession } from "@/lib/stores/session";
import { cn, prefersReducedMotion } from "@/lib/utils";
import { readProgress, saveProgress } from "./progress";

/**
 * Engine Buku (plan/16 §4). Tier tinggi di produksi memakai page curl shader
 * WebGL; di sini tier "sedang": CSS 3D dengan lembar yang benar-benar bisa
 * ditarik (drag), bayangan lipatan, dan ketebalan tepi yang berubah sesuai
 * progres. Mode: spread, tunggal (HP), vertikal (webtoon).
 * Semua kontrol bisa dipakai keyboard; daftar pintasan ada di SHORTCUTS.
 */

type Mode = "spread" | "tunggal" | "vertikal";

const MODES = [
  ["spread", Columns2, "Spread"],
  ["tunggal", RectangleVertical, "Tunggal"],
  ["vertikal", Rows3, "Vertikal"],
] as const;

const SHORTCUTS: [string[], string][] = [
  [["←", "→"], "Balik halaman"],
  [["PgUp", "PgDn"], "Balik halaman"],
  [["Spasi"], "Halaman berikutnya (Shift: sebelumnya)"],
  [["Home", "End"], "Sampul / halaman terakhir"],
  [["[", "]"], "Bab sebelumnya / berikutnya"],
  [["1", "2", "3"], "Mode spread / tunggal / vertikal"],
  [["Z"], "Zoom; panah untuk menggeser"],
  [["B"], "Tandai halaman ini"],
  [["G"], "Semua halaman"],
  [["C"], "Komentar halaman ini"],
  [["M"], "Putar / jeda musik"],
  [["?"], "Daftar pintasan"],
  [["Esc"], "Tutup panel / keluar zoom"],
];

/** Fokus masuk ke dialog, berputar di dalamnya, dan kembali ke pemicu saat ditutup. */
function useDialogFocus(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    const prev = document.activeElement as HTMLElement | null;
    const sel = 'button:not([disabled]):not([tabindex="-1"]), a[href], input, textarea, [tabindex="0"]';
    (el?.querySelector<HTMLElement>("[data-autofocus]") ?? el?.querySelector<HTMLElement>(sel))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !el) return;
      const f = el.querySelectorAll<HTMLElement>(sel);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    el?.addEventListener("keydown", onKey);
    return () => {
      el?.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [ref]);
}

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
  const [help, setHelp] = useState(false);
  const [bookmark, setBookmark] = useState<number | null>(null);
  const [resume, setResume] = useState<number | null>(null);
  const vertRef = useRef<HTMLDivElement>(null);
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

  // Tautan ?hal=N langsung ke halaman itu; kalau tidak, tawarkan lanjut baca.
  useEffect(() => {
    const saved = readProgress(k.id);
    // localStorage baru terbaca setelah hidrasi
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBookmark(saved.bookmark ?? null);
    const hal = Number(new URLSearchParams(window.location.search).get("hal"));
    if (hal > 0 && hal <= N) {
      setSpread(Math.ceil(hal / 2));
      setSingle(hal);
    } else if (saved.last && saved.last > 2) setResume(saved.last);
  }, [k.id, N]);

  const touched = useRef(false);
  useEffect(() => {
    // Jangan menimpa posisi tersimpan dengan sampul saat buku baru dibuka.
    if (!touched.current && pageNow <= 1) return;
    touched.current = true;
    saveProgress(k.id, { last: pageNow });
  }, [k.id, pageNow]);

  const scrollToPage = (p: number, smooth = true) =>
    document.getElementById(`hal-${p}`)?.scrollIntoView({ behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto" });

  const goForward = useCallback(() => {
    if (mode === "vertikal") return scrollToPage(Math.min(N, single + 1));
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
    if (mode === "vertikal") return scrollToPage(Math.max(0, single - 1));
    if (flip) return;
    if (mode === "spread") {
      if (spread <= 0) return;
      setFlip("back");
      angle.set(-180);
      animate(angle, 0, { duration: prefersReducedMotion() ? 0.01 : 0.85, ease: [0.3, 0, 0.15, 1], onComplete: () => { setSpread((s) => s - 1); setFlip(null); angle.set(0); } });
    } else if (mode === "tunggal" && single > 0) setSingle((s) => s - 1);
  }, [flip, mode, spread, single, angle]);

  const jumpToPage = useCallback(
    (p: number, smooth = true) => {
      const page = Math.max(0, Math.min(N, p));
      setSpread(Math.ceil(page / 2));
      setSingle(page);
      setResume(null);
      if (mode === "vertikal") scrollToPage(page, smooth);
    },
    [N, mode],
  );

  /** Ganti mode tanpa kehilangan halaman yang sedang dibaca. */
  const switchMode = useCallback(
    (m: Mode) => {
      if (flip) return;
      const p = mode === "spread" ? (spread === 0 ? 0 : spread * 2 - 1) : single;
      setSingle(p);
      setSpread(Math.ceil(p / 2));
      setZoom(null);
      setMode(m);
    },
    [flip, mode, spread, single],
  );

  useEffect(() => {
    if (mode !== "vertikal") return;
    scrollToPage(single, false);
    vertRef.current?.focus({ preventScroll: true });
    // hanya saat masuk mode vertikal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const toggleBookmark = useCallback(() => {
    setBookmark((b) => {
      const next = b === pageNow ? null : pageNow;
      saveProgress(k.id, { bookmark: next });
      return next;
    });
  }, [k.id, pageNow]);

  const toggleZoom = useCallback(() => {
    if (mode === "vertikal") return;
    const r = stageRef.current?.getBoundingClientRect();
    setZoom((z) => (z ? null : { x: (r?.width ?? 0) / 2, y: (r?.height ?? 0) / 2 }));
  }, [mode]);

  const chapterIdx = Math.max(0, book.chapters.findLastIndex((c) => c.start <= Math.max(1, pageNow)));
  const toggleMusic = usePlayer((s) => s.toggle);
  const musicOn = usePlayer((s) => s.playing);
  const musicNow = usePlayer((s) => s.current);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        if (help) setHelp(false);
        else if (grid) setGrid(false);
        else if (drawer) setDrawer(false);
        else setZoom(null);
        return;
      }
      const t = e.target as HTMLElement | null;
      // Kolom isian & slider memakai panahnya sendiri; dialog menangani tombolnya sendiri.
      if (t?.closest?.("input, textarea, select, [contenteditable]") || help || grid || drawer) return;
      if (t?.closest?.('[role="radiogroup"]') && e.key.startsWith("Arrow")) return;
      const onControl = !!t?.closest?.("button, a");
      const next = book.direction === "rtl" ? goBack : goForward;
      const prev = book.direction === "rtl" ? goForward : goBack;
      if (zoom && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const r = stageRef.current?.getBoundingClientRect();
        const step = 60;
        const dx = e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0;
        const dy = e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0;
        setZoom((z) => z && { x: Math.max(0, Math.min(r?.width ?? z.x, z.x + dx)), y: Math.max(0, Math.min(r?.height ?? z.y, z.y + dy)) });
        return;
      }
      const act = (fn: () => void) => {
        e.preventDefault();
        fn();
      };
      switch (e.key) {
        case "ArrowRight":
          return act(next);
        case "ArrowLeft":
          return act(prev);
        case "PageDown":
          return act(goForward);
        case "PageUp":
          return act(goBack);
        case " ":
          if (onControl) return;
          return act(e.shiftKey ? goBack : goForward);
        case "Home":
          return act(() => jumpToPage(0));
        case "End":
          return act(() => jumpToPage(N));
        case "]":
          return act(() => jumpToPage(book.chapters[Math.min(book.chapters.length - 1, chapterIdx + 1)].start));
        case "[":
          return act(() => jumpToPage(book.chapters[Math.max(0, chapterIdx - 1)].start));
        case "1":
          return act(() => switchMode("spread"));
        case "2":
          return act(() => switchMode("tunggal"));
        case "3":
          return act(() => switchMode("vertikal"));
      }
      switch (e.key.toLowerCase()) {
        case "z":
          return act(toggleZoom);
        case "b":
          return act(toggleBookmark);
        case "g":
          return act(() => setGrid(true));
        case "c":
          return act(() => setDrawer(true));
        case "m":
          return act(() => usePlayer.getState().current && toggleMusic());
        case "?":
          return act(() => setHelp(true));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goForward, goBack, jumpToPage, switchMode, toggleBookmark, toggleZoom, toggleMusic, book, N, chapterIdx, help, grid, drawer, zoom]);

  /** Radiogroup: panah memindahkan pilihan sekaligus fokus. */
  const onModeKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const i = MODES.findIndex(([m]) => m === mode);
    const nextIdx = (i + delta + MODES.length) % MODES.length;
    switchMode(MODES[nextIdx][0]);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[nextIdx]?.focus();
  };

  const discussed = useMemo(
    () =>
      Object.entries(SEED_COMMENTS)
        .filter(([p]) => +p <= N)
        .sort((a, b) => b[1].length - a[1].length)[0]?.[0],
    [N],
  );

  // Konteks Jev: bab & halaman yang benar-benar ada
  const handlersRef = useRef<BukuHandlers>(null!);
  handlersRef.current = {
    "buku.goToChapter": (s) => jumpToPage(book.chapters[s.chapter - 1]?.start ?? 1),
    "buku.goToPage": (s) => jumpToPage(s.page),
    "buku.setMode": (s) => switchMode(s.mode),
    "buku.bookmark": () => {
      if (bookmark !== pageNow) toggleBookmark();
    },
    "buku.resume": () => {
      const p = bookmark ?? readProgress(k.id).last;
      if (p) jumpToPage(p);
    },
    "buku.mostDiscussed": () => {
      if (discussed) jumpToPage(+discussed);
      setDrawer(true);
    },
    "buku.openComments": () => setDrawer(true),
    "buku.zoom": (s) => {
      if (s.on !== !!zoom) toggleZoom();
    },
  };
  const stable = useMemo<BukuHandlers>(
    () => ({
      "buku.goToChapter": (s) => handlersRef.current["buku.goToChapter"](s),
      "buku.goToPage": (s) => handlersRef.current["buku.goToPage"](s),
      "buku.setMode": (s) => handlersRef.current["buku.setMode"](s),
      "buku.bookmark": (s) => handlersRef.current["buku.bookmark"](s),
      "buku.resume": (s) => handlersRef.current["buku.resume"](s),
      "buku.mostDiscussed": (s) => handlersRef.current["buku.mostDiscussed"](s),
      "buku.openComments": (s) => handlersRef.current["buku.openComments"](s),
      "buku.zoom": (s) => handlersRef.current["buku.zoom"](s),
    }),
    [],
  );
  useJevContext({ kind: "buku", chapters: book.chapters.length, pages: N, title: k.title, karyaId: k.id }, { buku: stable });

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
  const chapter = book.chapters[chapterIdx];
  const atEnd = mode === "spread" ? spread >= maxSpread : single >= N;
  const pagesLeft = Math.max(0, N - pageNow);
  const shownPages = mode === "spread" ? [leftOf(spread), rightOf(spread)].filter((p) => p >= 1 && p <= N) : [single];
  const bookmarked = bookmark != null && shownPages.includes(bookmark);
  const pageLabel = mode === "spread" && spread === 0 ? "Sampul" : `Halaman ${shownPages.join(" dan ")} dari ${N}`;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[#0e0a18] text-paper" data-theme="dark">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_45%,rgba(255,214,170,0.13),transparent_70%),radial-gradient(40%_40%_at_80%_10%,rgba(107,53,255,0.18),transparent_70%)]" />

      {/* bilah atas */}
      <header className="relative z-10 flex h-16 items-center gap-3 px-4 sm:px-6">
        <Link href={`/k/${k.id}`} className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-white/80 hover:bg-white/10">
          <ArrowLeft className="h-4 w-4" /> Keluar
        </Link>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold">{k.title} <span className="font-normal text-white/50">· {chapter.title}</span></p>
          <p className="truncate text-[12px] text-white/45">@{k.owner} · {book.cover} · {N} halaman</p>
        </div>
        {musicNow && (
          <button type="button" onClick={() => toggleMusic()} aria-label={musicOn ? `Jeda musik ${musicNow.title}` : `Putar musik ${musicNow.title}`} title="Musik (M)" className="ml-auto hidden h-9 max-w-[200px] items-center gap-2 rounded-full bg-white/5 px-3 text-[12.5px] font-medium text-white/80 hover:bg-white/10 md:inline-flex">
            {musicOn ? <Pause className="h-3.5 w-3.5 shrink-0 fill-current" /> : <Music2 className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{musicNow.title}</span>
          </button>
        )}
        <div role="radiogroup" aria-label="Mode baca" onKeyDown={onModeKey} className={cn("flex items-center gap-1 rounded-full bg-white/5 p-1", !musicNow && "ml-auto", musicNow && "ml-auto md:ml-0")}>
          {MODES.map(([m, Icon, label], i) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} aria-label={label} tabIndex={mode === m ? 0 : -1} onClick={() => switchMode(m)} title={`${label} (${i + 1})`} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold transition-colors", mode === m ? "bg-white text-night" : "text-white/70 hover:text-white")}>
              <Icon className="h-4 w-4" /> <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={toggleBookmark} aria-pressed={bookmarked} aria-label="Tandai halaman ini" title="Tandai (B)" className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-white/10", bookmarked ? "text-lavender" : "text-white/70")}><Bookmark className={cn("h-4 w-4", bookmarked && "fill-current")} /></button>
        <button type="button" onClick={() => setGrid(true)} aria-label="Semua halaman" title="Semua halaman (G)" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white/70 hover:bg-white/10"><LayoutGrid className="h-4 w-4" /></button>
        <button type="button" onClick={() => setHelp(true)} aria-label="Pintasan keyboard" title="Pintasan keyboard (?)" className="hidden h-10 w-10 items-center justify-center rounded-full text-white/70 hover:bg-white/10 sm:inline-flex"><Keyboard className="h-4 w-4" /></button>
      </header>

      <p role="status" aria-live="polite" className="sr-only">{`${pageLabel}. ${chapter.title}.`}</p>

      {/* judul bab muncul sebentar saat memasuki bab baru */}
      <AnimatePresence>
        <motion.p
          key={chapter.title}
          aria-hidden
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: [0, 1, 1, 0], y: 0 }}
          transition={{ duration: 2.6, times: [0, 0.12, 0.75, 1] }}
          className="pointer-events-none absolute left-1/2 top-[72px] z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/40 px-4 py-1.5 font-display text-[15px] italic text-lavender backdrop-blur"
        >
          {chapter.title}
        </motion.p>
      </AnimatePresence>

      {/* panggung */}
      {mode === "vertikal" ? (
        <div
          ref={vertRef}
          tabIndex={0}
          role="group"
          aria-roledescription="buku"
          aria-label={`${k.title}, gulir vertikal`}
          onScroll={(e) => {
            const h = document.getElementById("hal-0")?.offsetHeight;
            if (h) setSingle(Math.max(0, Math.min(N, Math.round((e.currentTarget.scrollTop - 24) / h))));
          }}
          className="relative z-0 flex-1 overflow-y-auto outline-none"
        >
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
          {/* lampu baca yang bernapas & permukaan meja */}
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[120%] w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,220,175,0.14),transparent)] [animation:breathe_11s_ease-in-out_infinite]" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#1b1329] to-transparent" />
          <motion.div
            initial={{ scale: 0.55, rotateX: 38, y: 120, opacity: 0 }}
            animate={opened ? { scale: zoom ? 1.8 : 1, rotateX: 0, y: 0, opacity: 1 } : {}}
            transition={{ duration: zoom ? 0.5 : 1.1, ease: [0.3, 0, 0, 1] }}
            style={{ transformOrigin: zoom ? `${zoom.x}px ${zoom.y}px` : "center", transformStyle: "preserve-3d" }}
          >
            <motion.div
              ref={stageRef}
              data-spread={mode === "spread" ? spread : single}
              tabIndex={0}
              role="group"
              aria-roledescription="buku"
              aria-label={`${k.title}. ${pageLabel}. Tekan tanda tanya untuk daftar pintasan.`}
              className="relative touch-none select-none rounded-[3px] outline-offset-8 [transform-style:preserve-3d]"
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

              {/* pita penanda jatuh dari tepi atas halaman */}
              <AnimatePresence>
                {bookmarked && !flip && (
                  <motion.span
                    aria-hidden
                    initial={{ y: -40, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -40, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 18 }}
                    className="absolute -top-1 right-8 z-20 h-16 w-6 bg-lavender shadow-lg [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]"
                  />
                )}
              </AnimatePresence>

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
      <footer className="relative z-10 px-4 pb-5 sm:px-8">
        <AnimatePresence>
          {resume != null && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="mx-auto mb-3 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 pl-4 text-[13px] backdrop-blur">
              <span className="text-white/70">Terakhir sampai hal. {resume}</span>
              <button type="button" onClick={() => jumpToPage(resume)} className="h-8 rounded-full bg-lavender px-3.5 font-semibold text-night">Lanjut baca</button>
              <button type="button" onClick={() => setResume(null)} aria-label="Abaikan" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:bg-white/10"><X className="h-3.5 w-3.5" /></button>
            </motion.div>
          )}
          {atEnd && !flip && mode !== "vertikal" && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="mx-auto mb-3 flex w-fit items-center gap-2 rounded-full border border-lavender/30 bg-lavender/10 p-1 pl-4 text-[13px] backdrop-blur">
              <span className="font-display italic text-lavender">Tamat. Terima kasih sudah membaca.</span>
              <button type="button" onClick={() => jumpToPage(0)} className="h-8 rounded-full px-3 font-semibold text-white/80 hover:bg-white/10">Ulangi</button>
              <button type="button" onClick={() => setDrawer(true)} className="h-8 rounded-full bg-lavender px-3.5 font-semibold text-night">Tulis kesan</button>
            </motion.div>
          )}
        </AnimatePresence>
        {/* rel bab: lompat langsung, tiap bab satu tombol */}
        {book.chapters.length > 1 && (
          <nav aria-label="Bab" className="mx-auto mb-1 hidden h-6 max-w-3xl pr-20 sm:block">
            <div className="relative h-full">
              {book.chapters.map((c, i) => (
                <button key={c.title} type="button" onClick={() => jumpToPage(c.start)} aria-label={c.title} aria-current={i === chapterIdx ? "true" : undefined} className={cn("absolute top-0 -translate-x-1/2 rounded-full px-2 py-0.5 text-[11.5px] font-semibold transition-colors first:translate-x-0", i === chapterIdx ? "text-lavender" : "text-white/45 hover:text-white")} style={{ left: `${(c.start / N) * 100}%` }}>
                  Bab {i + 1}
                </button>
              ))}
              {bookmark != null && <span aria-hidden className="absolute -bottom-1 h-2 w-1.5 -translate-x-1/2 bg-lavender [clip-path:polygon(0_0,100%_0,100%_100%,50%_75%,0_100%)]" style={{ left: `${(bookmark / N) * 100}%` }} />}
            </div>
          </nav>
        )}
        <div className="mx-auto flex max-w-3xl items-center gap-4">
          <input
            type="range"
            min={0}
            max={mode === "spread" ? maxSpread : N}
            value={mode === "spread" ? spread : single}
            onChange={(e) => {
              setResume(null);
              if (mode === "spread") setSpread(+e.target.value);
              else if (mode === "tunggal") setSingle(+e.target.value);
              else jumpToPage(+e.target.value, false);
            }}
            aria-label="Posisi halaman"
            aria-valuetext={`${pageLabel}. ${chapter.title}`}
            className="flex-1 accent-[#c9b8ff]"
          />
          <span className="tabular w-16 text-right font-mono text-[13px] text-white/70">{pageNow}/{N}</span>
        </div>
        <div className="mx-auto mt-2 flex max-w-3xl items-center justify-between text-[12.5px] text-white/55">
          <button type="button" onClick={() => setDrawer(true)} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 hover:bg-white/10 hover:text-white">
            <MessageSquare className="h-4 w-4" /> {comments.length} komentar di halaman ini
          </button>
          <span className="tabular hidden sm:inline">± {Math.max(1, Math.ceil((pagesLeft * 12) / 60))} mnt lagi · tekan <kbd className="rounded border border-white/20 px-1 font-mono text-[11px]">?</kbd> untuk pintasan</span>
        </div>
      </footer>

      <AnimatePresence>
        {drawer && <CommentDrawer page={pageNow} comments={comments} onClose={() => setDrawer(false)} karya={k} />}
        {grid && <GridDialog karya={k} pageNow={pageNow} bookmark={bookmark} onPick={(p) => { jumpToPage(p); setGrid(false); }} onClose={() => setGrid(false)} />}
        {help && <HelpDialog onClose={() => setHelp(false)} />}
      </AnimatePresence>
    </div>
  );
}

/** Semua halaman. Panah memindah fokus antar-gambar, Enter membuka halaman itu. */
function GridDialog({ karya: k, pageNow, bookmark, onPick, onClose }: { karya: Karya; pageNow: number; bookmark: number | null; onPick: (p: number) => void; onClose: () => void }) {
  const book = k.book!;
  const N = book.pages;
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref);
  const [focusPage, setFocusPage] = useState(Math.max(1, pageNow));

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[data-page]"));
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    let target = -1;
    if (e.key === "ArrowRight") target = i + 1;
    else if (e.key === "ArrowLeft") target = i - 1;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = items.length - 1;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      // pindah baris: gambar terdekat di kolom yang sama
      const down = e.key === "ArrowDown";
      const from = items[i].getBoundingClientRect();
      let best = Infinity;
      items.forEach((el, j) => {
        const r = el.getBoundingClientRect();
        if (down ? r.top <= from.top + 4 : r.top >= from.top - 4) return;
        const score = Math.abs(r.top - from.top) * 4 + Math.abs(r.left - from.left);
        if (score < best) {
          best = score;
          target = j;
        }
      });
    } else return;
    e.preventDefault();
    items[target]?.focus();
  };

  return (
    <motion.div ref={ref} role="dialog" aria-modal="true" aria-label="Semua halaman" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 overflow-y-auto bg-[#0e0a18]/95 p-6 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <p className="font-semibold">Semua halaman</p>
        <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"><X className="h-5 w-5" /></button>
      </div>
      <div onKeyDown={onKey}>
        {book.chapters.map((c, ci) => {
          const end = book.chapters[ci + 1]?.start ?? N + 1;
          return (
            <div key={c.title} className="mx-auto mt-6 max-w-5xl">
              <p className="eyebrow text-lavender">{c.title}</p>
              <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-8">
                {Array.from({ length: end - c.start }, (_, j) => c.start + j).map((p) => (
                  <button
                    key={p}
                    type="button"
                    data-page={p}
                    data-autofocus={p === focusPage ? true : undefined}
                    tabIndex={p === focusPage ? 0 : -1}
                    onFocus={() => setFocusPage(p)}
                    onClick={() => onPick(p)}
                    aria-label={`Halaman ${p}${p === bookmark ? ", ditandai" : ""}`}
                    aria-current={p === pageNow ? "page" : undefined}
                    className={cn("relative aspect-[2/3] overflow-hidden rounded-sm ring-2 transition", p === pageNow ? "ring-lavender" : "ring-transparent hover:ring-white/30")}
                  >
                    <Page karya={k} index={p} />
                    {p === bookmark && <span aria-hidden className="absolute right-1 top-0 h-5 w-3 bg-lavender [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]" />}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

function HelpDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <motion.div ref={ref} role="dialog" aria-modal="true" aria-label="Pintasan keyboard" initial={{ y: 12, scale: 0.98 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 32 }} onClick={(e) => e.stopPropagation()} className="max-h-full w-full max-w-md overflow-y-auto rounded-[24px] border border-white/10 bg-[#141026] p-6">
        <div className="flex items-center justify-between">
          <p className="text-[16px] font-semibold">Pintasan keyboard</p>
          <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"><X className="h-4 w-4" /></button>
        </div>
        <dl className="mt-4 divide-y divide-white/10">
          {SHORTCUTS.map(([keys, what]) => (
            <div key={what + keys[0]} className="flex items-center justify-between gap-4 py-2 text-[13.5px]">
              <dt className="text-white/75">{what}</dt>
              <dd className="flex shrink-0 gap-1">
                {keys.map((key) => <kbd key={key} className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-white/20 bg-white/5 px-1.5 font-mono text-[11.5px]">{key}</kbd>)}
              </dd>
            </div>
          ))}
        </dl>
      </motion.div>
    </motion.div>
  );
}

function CommentDrawer({ page, comments, onClose, karya: k }: { page: number; comments: { author: string; body: string }[]; onClose: () => void; karya: Karya }) {
  const [mine, setMine] = useState<string[]>([]);
  const [v, setV] = useState("");
  const run = useAuthAction();
  const user = useSession((s) => s.user);
  const ref = useRef<HTMLElement>(null);
  useDialogFocus(ref);
  return (
    <motion.aside ref={ref} role="dialog" aria-modal="true" aria-label={`Komentar halaman ${page}`} initial={{ x: 380 }} animate={{ x: 0 }} exit={{ x: 380 }} transition={{ type: "spring", stiffness: 320, damping: 34 }} className="absolute inset-y-0 right-0 z-30 flex w-full max-w-sm flex-col border-l border-white/10 bg-[#120d22]">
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
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder={`Komentar untuk halaman ${page}…`} aria-label="Komentar" data-autofocus className="h-10 flex-1 rounded-full bg-white/10 px-4 text-[14px] outline-none placeholder:text-white/40 focus:bg-white/15" />
        <button type="submit" className="h-10 rounded-full bg-lavender px-4 text-sm font-semibold text-night">Kirim</button>
      </form>
    </motion.aside>
  );
}
