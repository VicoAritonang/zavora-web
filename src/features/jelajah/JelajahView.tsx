"use client";

import { TurTombol } from "@/components/tur/TurTombol";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HelpCircle, Orbit, Pause, Play, Search, SlidersHorizontal, X } from "lucide-react";
import { MorphPath, Penjelas } from "@/components/poligon/Penjelas";
import { ngon, pathOf, radar } from "@/components/poligon/geometry";
import { Sheet } from "@/components/ui/Sheet";
import { Artwork } from "@/components/art/Artwork";
import { KaryaArt } from "@/components/art/KaryaArt";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { useDiscover } from "@/components/audio/useDiscover";
import { Chip, Eyebrow, EmptyState } from "@/components/ui/primitives";
import { MoodPad } from "@/features/mood/MoodPad";
import { FloorplanMini } from "@/components/feed/stages";
import { useJev } from "@/features/jev/store";
import type { Layout } from "@/features/jev/actions";
import { findCreator } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { CRAFT_CHIPS, CRAFT_LABEL, FORMAT_LABEL, formatDuration } from "@/lib/core/labels";
import { moodName, moodRank, rasaLabel, topDims } from "@/lib/core/rasa";
import { RASA_DIMS } from "@/lib/core/types";
import { getKarya } from "@/lib/data/karya";
import { jelajahScript } from "./penjelas";
import type { Craft, Karya, KaryaFormat } from "@/lib/core/types";
import { usePlayer } from "@/lib/stores/player";
import { cn } from "@/lib/utils";

const FORMATS: KaryaFormat[] = ["kanvas", "gelombang", "halaman", "cetak", "situs", "layar", "lookbook", "panggung", "buku", "dunia", "cartridge", "alas", "repo", "studi-kasus"];
const PAGE = 24;

interface RemoteHit {
  id: string;
  title: string;
  owner: string;
  craft: string;
}

const haystacks = new WeakMap<Karya, string>();
function searchable(k: Karya) {
  let h = haystacks.get(k);
  if (!h) {
    const c = findCreator(k.owner);
    haystacks.set(k, (h = `${k.title} ${k.description} ${k.tags.join(" ")} ${c?.name} ${c?.city} ${CRAFT_LABEL[k.craft]}`.toLowerCase()));
  }
  return h;
}

const LAYOUT_LABEL: Record<Layout, string> = {
  aliran: "Aliran",
  "dinding-galeri": "Dinding galeri",
  "rak-buku": "Rak buku",
  "contact-sheet": "Lembar kontak",
  "daftar-putar": "Daftar putar",
  "etalase-maket": "Etalase maket",
  banding: "Banding",
};

export function JelajahView() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fx = useJev((s) => s.exploreFx);
  const formatParam = sp.get("format") ?? "";
  const craftParam = sp.get("craft") ?? "";
  const formats = useMemo(() => formatParam.split(",").filter(Boolean) as KaryaFormat[], [formatParam]);
  const crafts = useMemo(() => craftParam.split(",").filter(Boolean) as Craft[], [craftParam]);
  const q = sp.get("q") ?? "";
  const layout = (sp.get("layout") as Layout) ?? "aliran";
  const sort = sp.get("sort") ?? "terbaru";
  const [mood, setMood] = useState<{ x: number; y: number } | null>(() => {
    const m = sp.get("mood");
    if (!m) return null;
    const [x, y] = m.split(",").map(Number);
    return { x, y };
  });
  const [showMood, setShowMood] = useState(!!sp.get("mood") || layout === "aliran");
  const [query, setQuery] = useState(q);
  // Titik Mood Pad tetap responsif; penyusunan ulang grid mengalah pada input.
  const deferredMood = useDeferredValue(mood);
  // Pencarian server (Meilisearch, cadangan pg_trgm): tahan salah ketik dan ikut
  // menemukan unggahan baru yang tidak ada di katalog bawaan.
  const [remote, setRemote] = useState<{ q: string; hits: RemoteHit[] } | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/v1/search?q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { karya?: RemoteHit[] } | null) => d?.karya && setRemote({ q, hits: d.karya }))
        .catch(() => {});
    }, 250);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);
  const remoteHits = remote?.q === q ? remote.hits : null;
  const remoteIds = useMemo(() => new Set(remoteHits?.map((h) => h.id) ?? []), [remoteHits]);
  const extra = useMemo(() => remoteHits?.filter((h) => !karya.some((k) => k.id === h.id)) ?? [], [remoteHits]);

  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") p.delete(k);
      else p.set(k, v);
    }
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };
  const toggleList = (key: "format" | "craft", list: string[], v: string) => set({ [key]: (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]).join(",") || null });

  const results = useMemo(() => {
    let list = karya.filter((k) => {
      if (formats.length && !formats.includes(k.format)) return false;
      if (crafts.length && !crafts.includes(k.craft)) return false;
      if (q && !remoteIds.has(k.id)) {
        const hay = searchable(k);
        if (!q.toLowerCase().split(/\s+/).every((w) => hay.includes(w) || (w === "lucu" && k.rasa.ceria > 0.5))) return false;
      }
      return true;
    });
    if (deferredMood) list = moodRank(list, deferredMood.x, deferredMood.y);
    else if (sort === "rasa") list = moodRank(list, 0.2, -0.8);
    else if (sort === "signal") list = [...list].sort((a, b) => b.critiques.length - a.critiques.length);
    else list = [...list].sort((a, b) => a.hoursAgo - b.hoursAgo);
    return list;
  }, [formats, crafts, q, deferredMood, sort, remoteIds]);

  const activeChips = [...formats.map((f) => ({ k: "format" as const, v: f, label: FORMAT_LABEL[f] })), ...crafts.map((c) => ({ k: "craft" as const, v: c, label: CRAFT_LABEL[c] })), ...(q ? [{ k: "q" as const, v: q, label: `"${q}"` }] : [])];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Eyebrow>Jelajah</Eyebrow>
            <TurTombol id="jelajah" />
          </div>
          <h1 className="mt-3 heading-1">Karya kreator Indonesia</h1>
          <p className="mt-1 text-[14px] text-muted">Bisa dibuka penuh tanpa login. Lagu bisa diputar, game bisa dimainkan.</p>
        </div>
        <Link href="/galaksi" data-tur="ke-galaksi" className="inline-flex h-10 items-center gap-2 rounded-full bg-night px-4 text-sm font-semibold text-paper">
          <Orbit className="h-4 w-4 text-lavender" /> Jelajah Galaksi
        </Link>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: query || null });
        }}
        data-tur="cari"
        className="mt-6 flex items-center gap-2 rounded-full border border-line bg-surface p-1.5 pl-4 focus-within:border-accent"
      >
        <Search className="h-4 w-4 text-faint" />
        <label htmlFor="cari" className="sr-only">Cari karya</label>
        <input id="cari" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari judul, kota, tag… atau kalimat: “sore hujan di Bandung”" className="h-9 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint" />
        {query && <button type="button" aria-label="Hapus pencarian" onClick={() => { setQuery(""); set({ q: null }); }} className="text-faint hover:text-ink"><X className="h-4 w-4" /></button>}
        <button type="button" data-tur="mood" onClick={() => setShowMood((s) => !s)} aria-pressed={showMood} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold", showMood ? "bg-tint text-accent-soft-fg" : "text-muted hover:bg-sunken")}>
          <SlidersHorizontal className="h-4 w-4" /> Mood Pad
        </button>
      </form>

      <div data-jev="filter-bar" data-tur="saring" className="mt-4 space-y-2.5">
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {FORMATS.map((f) => <Chip key={f} as="button" active={formats.includes(f)} onClick={() => toggleList("format", formats, f)} className="shrink-0">{FORMAT_LABEL[f]}</Chip>)}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {CRAFT_CHIPS.map((c) => <Chip key={c.id} as="button" active={crafts.includes(c.id)} onClick={() => toggleList("craft", crafts, c.id)} className="shrink-0">{c.label}</Chip>)}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <AnimatePresence>
          {activeChips.map((c, i) => (
            <motion.button
              key={`${c.k}-${c.v}-${fx}`}
              type="button"
              initial={fx ? { opacity: 0, x: 260, y: 300, scale: 0.4 } : { opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 180, damping: 20, delay: fx ? i * 0.12 : 0 }}
              onClick={() => (c.k === "q" ? set({ q: null }) : toggleList(c.k, c.k === "format" ? formats : crafts, c.v))}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-3 text-[13px] font-semibold text-on-accent"
            >
              {c.label} <X className="h-3.5 w-3.5" />
            </motion.button>
          ))}
        </AnimatePresence>
        <span className="tabular text-[13px] text-muted">{results.length} karya{mood && ` · disusun untuk rasa ${moodName(mood.x, mood.y)}`}</span>
        <div data-tur="susunan" className="ml-auto flex gap-1 overflow-x-auto no-scrollbar">
          {(Object.keys(LAYOUT_LABEL) as Layout[]).map((l) => (
            <button key={l} type="button" onClick={() => set({ layout: l === "aliran" ? null : l })} aria-pressed={layout === l} className={cn("h-8 shrink-0 rounded-full px-3 text-[12px] font-semibold", layout === l ? "bg-ink text-bg" : "text-muted hover:bg-sunken")}>
              {LAYOUT_LABEL[l]}
            </button>
          ))}
        </div>
      </div>

      <div className={cn("mt-6 grid gap-8", showMood && "lg:grid-cols-[260px_minmax(0,1fr)]")}>
        {showMood && (
          <div className="lg:sticky lg:top-24 lg:h-fit">
            <MoodPad value={mood ?? { x: 0, y: 0 }} onChange={setMood} onCommit={(v) => set({ mood: `${v.x.toFixed(2)},${v.y.toFixed(2)}` })} className="mx-auto max-w-[260px]" />
            {mood && <button type="button" onClick={() => { setMood(null); set({ mood: null }); }} className="mx-auto mt-1 block text-[12px] font-semibold text-muted hover:text-ink">Reset rasa</button>}
            <RasaLive list={results} />
          </div>
        )}
        <div data-tur="hasil" className="min-w-0">
          {extra.length > 0 && (
            <ul aria-label="Karya baru yang cocok" className="mb-6 flex flex-wrap gap-2">
              {extra.map((h) => (
                <li key={h.id}>
                  <Link href={`/k/${h.id}`} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] hover:border-line-strong">
                    <b className="font-semibold">{h.title}</b> <span className="text-muted">@{h.owner} · {CRAFT_LABEL[h.craft as Craft] ?? h.craft}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {results.length === 0 && extra.length === 0 ? (
            <EmptyState title="Belum ada karya yang cocok" body="Coba lepaskan satu filter, atau tanyakan ke Zavai dengan kalimat biasa." />
          ) : (
            <LayoutGroup>
              <Results key={`${formatParam}|${craftParam}|${q}|${sort}|${layout}`} list={results} layout={layout} />
            </LayoutGroup>
          )}
        </div>
      </div>
    </div>
  );
}

const NO_RASA = RASA_DIMS.map(() => 0.5);
const RASA_GRID = [1, 0.5].map((k) => pathOf(ngon(12, 130, 92, 74 * k)));

/**
 * Bentuk rasa dari 8 karya teratas: poligon 12 sisi yang berubah wujud
 * setiap kali Mood Pad digeser, jadi pengguna melihat "rasa" yang sedang
 * mereka cari, bukan hanya urutan yang berubah.
 */
function RasaLive({ list }: { list: Karya[] }) {
  const [help, setHelp] = useState(false);
  const close = useCallback(() => setHelp(false), []);
  // kunci = id 8 karya teratas: bentuk hanya berubah bila urutannya benar-benar berubah
  const key = list.slice(0, 8).map((k) => k.id).join();
  const values = useMemo(() => {
    const top = list.slice(0, 8);
    return top.length ? RASA_DIMS.map((d) => top.reduce((s, k) => s + k.rasa[d], 0) / top.length) : NO_RASA;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const poly = useMemo(() => radar(values, 130, 92, 74), [values]);
  const strongest = useMemo(() => topDims(Object.fromEntries(RASA_DIMS.map((d, i) => [d, values[i]])) as Karya["rasa"], 3), [values]);
  const script = useMemo(() => {
    const a = getKarya("k-gadis-payung");
    const b = getKarya("m-senja-kaliurang");
    return a && b ? jelajahScript(a, b) : null;
  }, []);
  return (
    <div className="mx-auto mt-5 max-w-[260px] rounded-lg border border-line bg-surface p-3">
      <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
        Bentuk rasa
        {script && (
          <button type="button" onClick={() => setHelp(true)} className="inline-flex items-center gap-1 normal-case tracking-normal text-accent hover:underline">
            <HelpCircle className="h-3.5 w-3.5" /> Apa ini?
          </button>
        )}
      </p>
      <svg viewBox="0 0 260 184" className="mt-1 block h-auto w-full text-ink" aria-hidden>
        {RASA_GRID.map((d, i) => <path key={i} d={d} fill={i ? "none" : "var(--pg-bg)"} stroke="var(--pg-line)" strokeWidth={1} />)}
        <MorphPath poly={poly} duration={500} style={{ fill: "var(--pg-a)", opacity: 0.85 }} />
      </svg>
      <p className="text-center text-[12px] text-muted">Paling terasa: <b className="text-ink">{strongest.map(rasaLabel).join(", ")}</b></p>
      {/* lewat portal: kolom Mood Pad sticky membuat konteks tumpukan sendiri, jadi lembar di dalamnya akan tertutup kisi karya */}
      {script &&
        help &&
        createPortal(
          <Sheet open={help} onClose={close} label="Cara kerja Spektrum Rasa" className="sm:!max-w-lg">
            <div className="p-6 pt-12">
              <Penjelas script={script} eyebrow="Membaca bentuk rasa" />
            </div>
          </Sheet>,
          document.body,
        )}
    </div>
  );
}

function Results({ list, layout }: { list: Karya[]; layout: Layout }) {
  if (layout === "rak-buku") return <RakBuku list={list} />;
  if (layout === "etalase-maket") return <Etalase list={list} />;
  if (layout === "contact-sheet") return <ContactSheet list={list} />;
  if (layout === "daftar-putar") return <DaftarPutar list={list} />;
  if (layout === "banding") return <Banding list={list} />;
  return <Masonry list={list} big={layout === "dinding-galeri"} />;
}

/** Kartu dipasang bertahap saat mendekati layar, jadi ratusan karya tidak dimuat sekaligus. */
function Masonry({ list, big }: { list: Karya[]; big: boolean }) {
  const [count, setCount] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const more = count < list.length;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setCount((c) => c + PAGE), { rootMargin: "900px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, count]);
  const shown = list.slice(0, count);
  // Animasi susun ulang hanya sepadan selama jumlah kartunya sedikit.
  const animated = shown.length <= PAGE * 2;
  return (
    <>
    <div className={cn("gap-4 [&>*]:mb-6", big ? "columns-1 sm:columns-2" : "columns-2 md:columns-3 xl:columns-4")}>
      {shown.map((k) => (
        <motion.div layout={animated} layoutId={animated ? `tile-${k.id}` : undefined} key={k.id} className="break-inside-avoid" transition={{ type: "spring", stiffness: 260, damping: 32 }}>
          {big ? (
            <Link href={`/k/${k.id}`} data-jev={`karya-${k.id}`} className="block bg-sunken p-5 sm:p-8">
              <KaryaArt karya={k} className="block h-auto w-full shadow-[0_20px_50px_-20px_rgba(0,0,0,0.45)]" />
              <p className="mt-4 font-display text-lg">{k.title}</p>
              <p className="text-[13px] text-muted">{findCreator(k.owner)?.name}</p>
            </Link>
          ) : (
            <KaryaTile karya={k} />
          )}
        </motion.div>
      ))}
    </div>
    {more && <div ref={sentinel} aria-hidden className="h-px" />}
    </>
  );
}

/** Rak Buku (plan/17 §3.2): punggung buku berjajar, tarik untuk mengintip sampul. */
function RakBuku({ list }: { list: Karya[] }) {
  const books = list.filter((k) => ["buku", "panel", "halaman"].includes(k.format));
  const [hover, setHover] = useState<string | null>(books[0]?.id ?? null);
  return (
    <div className="rounded-lg bg-[linear-gradient(180deg,#efe7dc,#e2d6c5)] p-6 pb-0 dark:bg-[linear-gradient(180deg,#1c1533,#120d22)]">
      <div className="flex h-[300px] items-end gap-1.5 overflow-x-auto px-2 no-scrollbar">
        {books.map((k, i) => {
          const open = hover === k.id;
          const w = 34 + ((k.book?.pages ?? 20) / 24) * 14;
          return (
            <motion.div key={k.id} layoutId={`tile-${k.id}`} onPointerEnter={() => setHover(k.id)} animate={{ y: open ? -26 : 0, width: open ? 170 : w }} transition={{ type: "spring", stiffness: 260, damping: 26 }} className="relative shrink-0" style={{ height: 230 + (i % 3) * 18 }}>
              <Link href={k.format === "buku" ? `/imersif/buku/${k.id}` : `/k/${k.id}`} data-jev={`karya-${k.id}`} className="absolute inset-0 overflow-hidden rounded-[3px] shadow-[4px_0_10px_rgba(0,0,0,0.25)]">
                {k.id === "b-kos-angker" ? <Artwork scene={k.art.scene} seed={k.art.seed} palette={["#0b0817", "#2f2750", "#f2c46d", "#ef8354", "#c9b8ff"]} ratio={0.6} fit="cover" className="h-full w-full" /> : <KaryaArt karya={k} ratio={0.6} fit="cover" sizes="170px" className="h-full w-full" />}
                <div className={cn("absolute inset-0 flex items-center justify-center bg-black/35 transition-opacity", open && "opacity-0")}>
                  <span className="whitespace-nowrap font-display text-[14px] font-bold text-white [writing-mode:vertical-rl]">{k.title}</span>
                </div>
                {open && <p className="absolute inset-x-2 top-3 text-center font-display text-[15px] font-black uppercase leading-tight text-[#f2c46d] drop-shadow-[0_2px_0_#000]">{k.title}</p>}
              </Link>
            </motion.div>
          );
        })}
      </div>
      <div className="mx-[-24px] h-4 rounded-b-[var(--radius-lg)] bg-[#b08968] shadow-[0_6px_14px_rgba(0,0,0,0.25)] dark:bg-[#2f2750]" />
      <p className="py-3 text-center text-[12px] text-[#71737d]">Arahkan ke punggung buku untuk mengintip sampul · klik untuk membuka di engine Buku</p>
    </div>
  );
}

function Etalase({ list }: { list: Karya[] }) {
  const worlds = list.filter((k) => k.format === "dunia");
  const rest = list.filter((k) => k.format !== "dunia" && (k.craft === "arsitektur" || k.craft === "3d"));
  return (
    <div className="space-y-6">
      {worlds.map((k) => (
        <motion.div key={k.id} layoutId={`tile-${k.id}`} className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="grid md:grid-cols-[1.4fr_1fr]">
            <Link href={`/imersif/dunia/${k.dunia?.manifestId}`} data-jev={`karya-${k.id}`} className="group relative block aspect-[16/10] overflow-hidden">
              <KaryaArt karya={k} ratio={16 / 10} fit="cover" className="h-full w-full transition-transform duration-[2s] group-hover:scale-105" />
              <span className="absolute bottom-4 left-4 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-glow">Masuk ▸</span>
            </Link>
            <div className="flex flex-col p-6">
              <p className="eyebrow text-faint">Dunia · {k.sub}</p>
              <p className="mt-2 font-display text-2xl">{k.title}</p>
              <p className="mt-2 text-[14px] text-muted">{k.description}</p>
              <FloorplanMini className="mt-5 h-28 w-40 self-start rounded-lg border border-line bg-sunken p-2" />
              <p className="tabular mt-auto pt-4 text-[13px] text-muted">{k.dunia?.rooms} ruang · {k.dunia?.area} m² · {k.dunia?.location} · {findCreator(k.owner)?.name}</p>
            </div>
          </div>
        </motion.div>
      ))}
      {rest.length > 0 && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {rest.map((k) => <KaryaTile key={k.id} karya={k} />)}
        </div>
      )}
      <p className="text-center text-[13px] text-muted">Rumah lain sedang diproses pipeline import Founding Creators.</p>
    </div>
  );
}

function ContactSheet({ list }: { list: Karya[] }) {
  const photos = list.filter((k) => ["cetak", "kanvas", "lookbook"].includes(k.format));
  return (
    <div className="rounded-lg bg-[#141018] p-4">
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 lg:grid-cols-6">
        {photos.flatMap((k) => (k.media?.img ? [0] : [0, 1, 2]).map((j) => ({ k, j }))).map(({ k, j }) => (
          <Link key={`${k.id}-${j}`} href={`/k/${k.id}`} className="group relative aspect-[3/2] overflow-hidden border border-white/10">
            {k.media?.img ? (
              <KaryaArt karya={k} ratio={3 / 2} fit="cover" sizes="200px" className="h-full w-full grayscale-[0.2] transition-[filter] group-hover:grayscale-0" />
            ) : (
              <Artwork scene={k.art.scene} seed={k.art.seed + j * 31} palette={k.palette} ratio={3 / 2} fit="cover" className="h-full w-full grayscale-[0.2] transition-[filter] group-hover:grayscale-0" grain={false} />
            )}
            <span className="tabular absolute bottom-0.5 left-1 font-mono text-[9px] text-[#f2c46d]">{String(j + 1).padStart(2, "0")}A</span>
          </Link>
        ))}
      </div>
      <p className="mt-3 font-mono text-[11px] text-white/40">KODAK 400TX · ZAVORA · LEMBAR KONTAK</p>
    </div>
  );
}

/** Penanda tak terlihat: baris ini dihitung "ditemukan" setelah benar-benar dilihat. */
function Seen({ id }: { id: string }) {
  const ref = useDiscover<HTMLSpanElement>(id);
  return <span ref={ref} aria-hidden className="h-px w-px shrink-0" />;
}

function DaftarPutar({ list }: { list: Karya[] }) {
  const songs = list.filter((k) => k.format === "gelombang");
  const { current, playing, toggle } = usePlayer();
  return (
    <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {songs.map((k, i) => {
        const on = current?.id === k.id && playing;
        return (
          <motion.li layoutId={`tile-${k.id}`} key={k.id} className={cn("flex items-center gap-4 px-4 py-3", on && "bg-tint/60")}>
            <Seen id={k.id} />
            <span className="tabular w-5 text-center text-[13px] text-muted">{i + 1}</span>
            <button type="button" data-jev={`play-${k.id}`} onClick={() => toggle(k)} aria-label={on ? "Jeda" : `Putar ${k.title}`} className="relative h-11 w-11 shrink-0 overflow-hidden rounded-md">
              <KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} />
              <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white">{on ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}</span>
            </button>
            <div className="min-w-0 flex-1">
              <Link href={`/k/${k.id}`} className="block truncate font-semibold">{k.title}</Link>
              <p className="truncate text-[12px] text-muted">{findCreator(k.owner)?.name} · {k.sub}</p>
            </div>
            <span className="tabular hidden font-mono text-[12px] text-muted sm:block">{k.audio?.bpm} BPM · {k.audio?.key}</span>
            <span className="tabular font-mono text-[12px] text-muted">{formatDuration(k.audio?.durationSec ?? 0)}</span>
          </motion.li>
        );
      })}
    </ol>
  );
}

function Banding({ list }: { list: Karya[] }) {
  const pair = list.filter((k) => k.format === "kanvas").slice(0, 2);
  const [lens, setLens] = useState(true);
  return (
    <div>
      <button type="button" onClick={() => setLens((l) => !l)} className="mb-3 text-[13px] font-semibold text-accent">{lens ? "Matikan" : "Nyalakan"} Lensa peta nilai</button>
      <div className="grid gap-4 sm:grid-cols-2">
        {pair.map((k) => (
          <motion.div key={k.id} layoutId={`tile-${k.id}`} className="rounded-lg bg-sunken p-4">
            <KaryaArt karya={k} lens={lens ? "nilai" : "none"} className="block h-auto w-full" />
            <p className="mt-3 font-semibold">{k.title}</p>
            <p className="text-[13px] text-muted">{findCreator(k.owner)?.name}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
