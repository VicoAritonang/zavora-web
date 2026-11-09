"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Bookmark, Check, ChevronLeft, ChevronRight, Coffee, Disc3, ListPlus, Maximize2, Minus, Pause, Play, Plus, Share2, Sparkles, Type, Headphones } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { CrossIcon, SYMBOL_BOTTOM, SYMBOL_TOP } from "@/components/brand/Brand";
import { Ambience, ambienceVars, LiveBars, sceneFor, SCENES, Vinyl } from "@/components/audio/Ambience";
import { useAudioLevel } from "@/components/audio/useAudioLevel";
import { Waveform } from "@/components/audio/Waveform";
import { sendTrack } from "@/components/global/RuangDengar";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { SitusViewer, STAGES, VideoViewer } from "@/components/feed/stages";
import { Avatar, Chip, CreatorLink, Pill, StatusChip } from "@/components/ui/primitives";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Burst, Reveal, ScrollProgress, Stagger, StaggerItem } from "@/components/ui/motion";
import { findJam, findRuang } from "@/lib/data/community";
import { DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { getKarya, karya as allKarya, karyaBy } from "@/lib/data/karya";
import { creditHref } from "@/lib/data/karya-real";
import { CRAFT_LABEL, formatDuration } from "@/lib/core/labels";
import { rasaLabel, titikSilang, topDims } from "@/lib/core/rasa";
import { SOCIAL } from "@/lib/core/social";
import type { Comment, Karya, SocialLinks } from "@/lib/core/types";
import { SocialIcon, useCreatorLinks } from "@/features/profil/SocialLinks";
import { useAuthAction } from "@/lib/stores/intent";
import { usePlayer } from "@/lib/stores/player";
import { useSession, type MyComment } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import type { Stem } from "@/lib/audio/synth";
import { cn } from "@/lib/utils";

type Tab = "karya" | "jejak" | "kritik";

const NO_COMMENTS: MyComment[] = [];

export function KaryaDetail({ id }: { id: string }) {
  const k = getKarya(id)!;
  const [tab, setTab] = useState<Tab>("karya");
  const owner = findCreator(k.owner)!;
  const allCrossings = useMemo(() => titikSilang(k, allKarya, 8), [k]);
  const crossings = allCrossings.slice(0, 4);
  const more = useMemo(() => karyaBy(k.owner).filter((x) => x.id !== k.id).slice(0, 4), [k]);
  const idx = useMemo(() => allKarya.findIndex((x) => x.id === k.id), [k]);
  const prev = allKarya[(idx - 1 + allKarya.length) % allKarya.length];
  const next = allKarya[(idx + 1) % allKarya.length];
  useArrowNav(`/k/${prev.id}`, `/k/${next.id}`);

  return (
    <div className="mx-auto max-w-[1240px]">
      <ScrollProgress />
      <div className="mb-5 flex items-center gap-3">
        <nav aria-label="Remah roti" className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-muted">
          <Link href="/jelajah" className="hover:text-ink">Jelajah</Link>
          <span>/</span>
          <Link href={`/jelajah?craft=${k.craft}`} className="hover:text-ink">{CRAFT_LABEL[k.craft]}</Link>
          <span>/</span>
          <span className="truncate text-ink">{k.title}</span>
        </nav>
        <span className="hidden items-center gap-1 sm:flex">
          <Link href={`/k/${prev.id}`} aria-label={`Karya sebelumnya: ${prev.title}`} title="Sebelumnya (←)" className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-line-strong hover:text-ink">
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <Link href={`/k/${next.id}`} aria-label={`Karya berikutnya: ${next.title}`} title="Berikutnya (→)" className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-line-strong hover:text-ink">
            <ChevronRight className="h-4 w-4" />
          </Link>
        </span>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <MediaViewer karya={k} showPins={tab === "kritik"} />
          <div className="mt-6 flex items-center justify-between">
            <Segmented
              label="Bagian karya"
              value={tab}
              onChange={setTab}
              options={[
                { value: "karya", label: "Karya" },
                { value: "jejak", label: <>Jejak <span className="tabular text-faint">{k.jejak?.length ?? 0}</span></> },
                { value: "kritik", label: <>Kritik <span className="tabular text-faint">{k.critiques.length}</span></> },
              ]}
            />
            {k.aiLabel === "assisted" ? <Pill tone="muted">Dibantu AI · dideklarasikan</Pill> : <Pill tone="muted">Tanpa AI generatif</Pill>}
          </div>
          <div id="kritik" className="mt-6 scroll-mt-24">
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
                {tab === "karya" && <About karya={k} />}
                {tab === "jejak" && <JejakTab karya={k} />}
                {tab === "kritik" && <KritikTab karya={k} />}
              </motion.div>
            </AnimatePresence>
          </div>
          <Comments karya={k} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
          <SidePanel karya={k} />
          <TitikSilangPanel source={k} crossings={crossings} />
        </aside>
      </div>

      {more.length > 0 && (
        <section className="mt-16">
          <Reveal><h2 className="heading-2">Karya lain dari {owner.name.split(" ")[0]}</h2></Reveal>
          <Stagger className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
            {more.map((m) => <StaggerItem key={m.id}><KaryaTile karya={m} /></StaggerItem>)}
          </Stagger>
        </section>
      )}
      <section className="mt-14">
        <Reveal>
          <h2 className="heading-2">Karya serupa dari craft lain</h2>
          <p className="mt-1 text-[14px] text-muted">Serendipity lintas disiplin, disusun dari Spektrum Rasa.</p>
        </Reveal>
        <Stagger className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
          {allCrossings.slice(4, 8).map((c) => <StaggerItem key={c.karya.id}><KaryaTile karya={c.karya} /></StaggerItem>)}
        </Stagger>
      </section>
      <NextUp karya={next} />
    </div>
  );
}

/** ← → pindah karya, hanya bila fokus tidak sedang di elemen yang memakai panah sendiri. */
function useArrowNav(prevHref: string, nextHref: string) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target !== document.body) return;
      if (e.key === "ArrowLeft") router.push(prevHref);
      if (e.key === "ArrowRight") router.push(nextHref);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, prevHref, nextHref]);
}

/** Penutup halaman: satu karya berikutnya, supaya akhir halaman bukan jalan buntu. */
function NextUp({ karya: n }: { karya: Karya }) {
  const c = findCreator(n.owner);
  return (
    <Reveal className="mt-16">
      <Link href={`/k/${n.id}`} className="group relative flex items-center gap-5 overflow-hidden rounded-[var(--radius-xl)] border border-line bg-surface p-4 transition-shadow hover:shadow-md sm:p-5">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[var(--radius-md)] sm:h-28 sm:w-36">
          <KaryaArt karya={n} ratio={1} fit="cover" className="h-full w-full transition-transform duration-700 group-hover:scale-110" grain={false} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow text-accent">Berikutnya <span className="hidden text-faint sm:inline">· tekan →</span></p>
          <p className="mt-2 truncate text-[1.35rem] font-medium tracking-[-0.02em]">{n.title}</p>
          <p className="truncate text-[13px] text-muted">{c?.name} · {CRAFT_LABEL[n.craft]}</p>
        </div>
        <span className="mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tint text-accent transition-transform duration-500 ease-[var(--ease-emphasized)] group-hover:translate-x-1">
          <ChevronRight className="h-5 w-5" />
        </span>
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-accent transition-transform duration-700 ease-[var(--ease-emphasized)] group-hover:scale-x-100" />
      </Link>
    </Reveal>
  );
}

// ── Media viewer per format ─────────────────────────────────────────
function MediaViewer({ karya: k, showPins }: { karya: Karya; showPins: boolean }) {
  if (k.format === "kanvas" || k.format === "lookbook") return <CanvasViewer karya={k} showPins={showPins} />;
  if (k.format === "gelombang") return <AudioViewer karya={k} />;
  if (k.format === "halaman") return <Reader karya={k} />;
  if (k.format === "situs") return <SitusViewer karya={k} />;
  if (k.media?.video) return <VideoViewer karya={k} />;
  if (k.format === "dunia") {
    const Stage = STAGES.dunia;
    return (
      <div className="space-y-4">
        <Stage karya={k} active live />
        <HealthReport />
      </div>
    );
  }
  const Stage = STAGES[k.format];
  return <Stage karya={k} active />;
}

const LENSES = [
  { id: "none", label: "Asli" },
  { id: "nilai", label: "Peta nilai" },
  { id: "siluet", label: "Siluet" },
  { id: "flip", label: "Flip" },
  { id: "komposisi", label: "Komposisi" },
] as const;

/** Lensa (plan/12 §3.5): alat lihat untuk kritik, berjalan di perangkatmu. */
function CanvasViewer({ karya: k, showPins }: { karya: Karya; showPins: boolean }) {
  const [lens, setLens] = useState<(typeof LENSES)[number]["id"]>("none");
  const [full, setFull] = useState(false);
  const pins = k.critiques.filter((c) => c.anchor && "x" in c.anchor);
  return (
    <div>
      <div className={cn("relative overflow-hidden rounded-[var(--radius-lg)] bg-sunken p-4 sm:p-8", full && "fixed inset-0 z-[90] flex items-center justify-center rounded-none bg-night p-6")}>
        <div className={cn("relative mx-auto", full ? "max-h-full max-w-[min(100%,80vh)]" : "max-w-[640px]")}>
          <KaryaArt
            karya={k}
            priority
            lens={lens === "komposisi" ? "none" : lens}
            className="block h-auto w-full rounded-sm shadow-[0_24px_60px_-24px_rgba(18,19,26,0.45)]"
            title={k.title}
          />
          {lens === "komposisi" && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
              {[33.3, 66.6].map((v) => (
                <g key={v} stroke="#c9b8ff" strokeWidth="0.25">
                  <line x1={v} y1="0" x2={v} y2="100" />
                  <line x1="0" y1={v} x2="100" y2={v} />
                </g>
              ))}
              <line x1="0" y1="100" x2="100" y2="0" stroke="#fff" strokeOpacity=".5" strokeWidth=".2" strokeDasharray="1 1" />
              <line x1="0" y1="0" x2="100" y2="100" stroke="#fff" strokeOpacity=".5" strokeWidth=".2" strokeDasharray="1 1" />
            </svg>
          )}
          {showPins &&
            pins.map((c, i) => {
              const a = c.anchor as { x: number; y: number };
              return (
                <motion.span
                  key={i}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: i * 0.1, type: "spring" }}
                  className="absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-accent text-[12px] font-bold text-white shadow-glow"
                  style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%` }}
                  title={c.improve}
                >
                  {i + 1}
                </motion.span>
              );
            })}
          {full && (
            <button type="button" onClick={() => setFull(false)} className="absolute -top-2 right-0 -translate-y-full rounded-full bg-white/10 px-3 py-1.5 text-sm text-white">
              Tutup · Esc
            </button>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[12.5px] font-semibold text-muted">◐ Lensa</span>
        {LENSES.map((l) => (
          <Chip key={l.id} as="button" active={lens === l.id} onClick={() => setLens(l.id)}>
            {l.label}
          </Chip>
        ))}
        <span className="ml-auto flex items-center gap-1.5">
          {k.palette.map((c) => (
            <span key={c} className="h-5 w-5 rounded-full ring-1 ring-black/5" style={{ background: c }} title={c} />
          ))}
          <button type="button" onClick={() => setFull(true)} aria-label="Layar penuh" className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink">
            <Maximize2 className="h-4 w-4" />
          </button>
        </span>
      </div>
      <p className="mt-2 text-[12px] text-faint">Lensa berjalan di perangkatmu. Tidak ada AI yang memberi nilai; hanya alat yang memang dipakai seniman.</p>
    </div>
  );
}

function AudioViewer({ karya: k }: { karya: Karya }) {
  const { current, playing, toggle, muted, toggleStem, setPanel } = usePlayer();
  const on = current?.id === k.id && playing;
  const a = k.audio!;
  const sceneId = sceneFor(k);
  const scene = SCENES[sceneId];
  const stage = useRef<HTMLDivElement>(null);
  useAudioLevel(stage, on);
  return (
    <div className="overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface">
      <div ref={stage} data-theme={scene.tone} data-playing={on} style={ambienceVars(k)} className="relative isolate overflow-hidden text-ink">
        <Ambience karya={k} scene={sceneId} />
        <div aria-hidden className={cn("absolute inset-0", scene.tone === "dark" ? "bg-[linear-gradient(90deg,rgba(8,6,15,0.62),rgba(8,6,15,0.4)_60%,transparent_88%)]" : "bg-[linear-gradient(90deg,rgba(255,248,230,0.75),transparent_80%)]")} />
        <div className="relative flex min-h-[340px] flex-col justify-end gap-6 p-6 sm:flex-row sm:items-end sm:justify-start sm:p-8">
          <Vinyl karya={k} spinning={on} size={208} />
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-accent">{CRAFT_LABEL[k.craft]} · {k.sub}</p>
            <h1 className="mt-3 font-display text-[clamp(2.2rem,5vw,3.4rem)] font-light leading-[1.02] tracking-[-0.03em]">{k.title}</h1>
            <p className="tabular mt-2 font-mono text-[13px] text-muted">{a.bpm} BPM · {a.key} · {formatDuration(a.durationSec)}</p>
            <p className="mt-2 max-w-md text-[13.5px] text-muted"><b className="font-semibold text-ink">{scene.name}.</b> {scene.tagline}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button size="lg" onClick={() => toggle(k)} icon={on ? <span className="h-3 w-3 rounded-[2px] bg-current" /> : <Headphones className="h-4 w-4" />}>
                {on ? "Jeda" : "Putar"}
              </Button>
              {current?.id !== k.id && <Button variant="outline" icon={<ListPlus className="h-4 w-4" />} onClick={() => sendTrack(k.id, "queue")}>Antrekan</Button>}
              <Button variant="ghost" icon={<Disc3 className="h-4 w-4" />} onClick={() => setPanel(true)}>Ruang Dengar</Button>
            </div>
            <LiveBars active={on} className="mt-4 max-w-xs text-accent" />
          </div>
        </div>
      </div>
      <div className="border-t border-line p-6 sm:p-8">
        <Waveform karya={k} height={96} bars={140} />
        {a.stems && (
          <div className="mt-6">
            <p className="eyebrow text-muted">Stem · solo/mute (engine Waktu)</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(a.stems as Stem[]).map((s) => {
                const isOn = !muted.includes(s);
                return (
                  <button key={s} type="button" onClick={() => toggleStem(s)} aria-pressed={isOn} className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors", isOn ? "border-accent bg-tint text-accent-soft-fg" : "border-line text-faint line-through")}>
                    <span className={cn("h-2 w-2 rounded-full", isOn ? "bg-accent" : "bg-line-strong")} /> {s}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[12px] text-faint">Bisa dicoba saat lagu diputar: matikan Drum untuk mendengar akor saja.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Reader({ karya: k }: { karya: Karya }) {
  const [size, setSize] = useState(19);
  const [dark, setDark] = useState(false);
  const t = k.text!;
  const poem = t.kind === "puisi";
  return (
    <div className={cn("paper-grain rounded-[var(--radius-lg)] border border-line px-6 py-10 transition-colors duration-500 sm:px-14 sm:py-16", dark ? "bg-[#100c1c] text-[#ece8f4]" : "bg-[#fdfcf8] text-[#12131a]")}>
      <div className="mb-10 flex items-center justify-between text-[12.5px]">
        <span className="font-semibold opacity-60">{t.kind} · {t.readMinutes} menit baca{t.series && ` · Bab ${t.series.bab}/${t.series.total}`}</span>
        <span className="flex items-center gap-1">
          <button type="button" aria-label="Kecilkan huruf" onClick={() => setSize((s) => Math.max(15, s - 1))} className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5"><Minus className="h-3.5 w-3.5" /></button>
          <Type className="h-4 w-4 opacity-60" />
          <button type="button" aria-label="Besarkan huruf" onClick={() => setSize((s) => Math.min(26, s + 1))} className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5"><Plus className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setDark((d) => !d)} className="ml-2 rounded-full border border-current/20 px-3 py-1 font-semibold opacity-75">{dark ? "Terang" : "Mode baca malam"}</button>
        </span>
      </div>
      <article className={cn("mx-auto max-w-[36rem] font-display", poem && "text-center")} style={{ fontSize: size, lineHeight: 1.75 }}>
        <h1 className="mb-10 text-[2.2em] font-light leading-[1.1] tracking-[-0.02em]">{k.title}</h1>
        {poem
          ? t.body.map((l, i) => (l ? <p key={i} className="italic">{l}</p> : <br key={i} />))
          : t.body.map((p, i) => (
              <p key={i} className={cn("mb-6", i === 0 && "first-letter:float-left first-letter:mr-3 first-letter:mt-2 first-letter:text-[3.6em] first-letter:leading-[0.75] first-letter:text-accent")}>
                {p}
              </p>
            ))}
        {t.series && <p className="mt-12 text-center text-[0.75em] font-semibold opacity-50">Bersambung ke Bab 2</p>}
      </article>
    </div>
  );
}

function HealthReport() {
  const items = [
    ["✓", "Diimpor dari glTF, sudah dalam meter"],
    ["✓", "12,9 MB → 2,8 MB (WebP + meshopt)"],
    ["✓", "135 rb segitiga, 37 material"],
    ["✓", "Navigasi: 5 ruang terhubung"],
    ["⚠", "Jendela tanpa kaca, ditambahkan saat impor"],
    ["✓", "Titik masuk: ruang tamu"],
  ];
  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow text-muted">Laporan kesehatan pipeline import</p>
        <span className="tabular rounded-full bg-success/12 px-2.5 py-1 text-[12px] font-semibold text-success">Skor siap-HP 86/100</span>
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 font-mono text-[12.5px] sm:grid-cols-2">
        {items.map(([i, t]) => (
          <li key={t} className="flex gap-2"><span className={i === "✓" ? "text-success" : "text-warning"}>{i}</span>{t}</li>
        ))}
      </ul>
    </div>
  );
}

// ── Tabs ────────────────────────────────────────────────────────────
function About({ karya: k }: { karya: Karya }) {
  return (
    <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
      <div>
        <p className="text-[16.5px] leading-relaxed">{k.description}</p>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {k.tags.map((t) => <Link key={t} href={`/jelajah?q=${t}`} className="rounded-full bg-sunken px-3 py-1 text-[12.5px] font-medium text-muted hover:text-ink">#{t}</Link>)}
        </div>
        {k.media?.credit && (
          <p className="mt-4 text-[12px] text-faint">
            Karya asli: {k.media.credit.author} · {k.media.credit.license} ·{" "}
            <a href={creditHref(k.media.credit)} target="_blank" rel="noopener noreferrer" className="underline hover:text-muted">sumber</a>. Dipakai sebagai data uji.
          </p>
        )}
      </div>
      <dl className="grid min-w-[220px] grid-cols-2 gap-x-6 gap-y-3 text-[13px] sm:grid-cols-1">
        <div><dt className="text-muted">Tools</dt><dd className="font-semibold">{k.tools.join(", ")}</dd></div>
        <div><dt className="text-muted">Rasa dominan</dt><dd className="font-semibold">{topDims(k.rasa).map(rasaLabel).join(" · ")}</dd></div>
        {k.wantsCritique && <div><dt className="text-muted">Minta kritik soal</dt><dd className="font-semibold text-accent">{k.critiqueFocus?.join(", ")}</dd></div>}
      </dl>
    </div>
  );
}

function JejakTab({ karya: k }: { karya: Karya }) {
  const steps = k.jejak;
  const [i, setI] = useState((steps?.length ?? 1) - 1);
  const [auto, setAuto] = useState(false);
  const total = steps?.length ?? 0;
  // Timelapse: maju satu tahap tiap 1,6 detik, berhenti di tahap terakhir.
  useEffect(() => {
    if (!auto) return;
    const t = window.setTimeout(() => {
      if (i >= total - 1) setAuto(false);
      else setI(i + 1);
    }, 1600);
    return () => window.clearTimeout(t);
  }, [auto, i, total]);
  if (!steps) return <p className="rounded-[var(--radius-lg)] border border-dashed border-line-strong p-8 text-center text-muted">Belum ada Jejak untuk karya ini. Proses juga konten: kreator bisa menambahkannya kapan saja.</p>;
  return (
    <div className="grid gap-6 sm:grid-cols-[1fr_260px]">
      <div className="overflow-hidden rounded-[var(--radius-lg)] bg-sunken p-4">
        <div className="grid">
          <AnimatePresence initial={false}>
            <motion.div key={i} className="[grid-area:1/1]" initial={{ opacity: 0, scale: 0.985, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.2, 0, 0, 1] }}>
              <KaryaArt karya={k} stage={steps[i].stage} className="mx-auto block h-auto max-h-[460px] w-auto max-w-full" />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!auto && i >= total - 1) setI(0);
              setAuto((a) => !a);
            }}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-surface px-3.5 text-[13px] font-semibold shadow-sm transition-colors hover:text-accent"
          >
            {auto ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            {auto ? "Jeda" : "Putar proses"}
          </button>
          <div className="flex flex-1 gap-1" aria-hidden>
            {steps.map((s, j) => (
              <span key={s.label} className="h-1 flex-1 overflow-hidden rounded-full bg-line">
                <motion.span className="block h-full origin-left bg-accent" initial={false} animate={{ scaleX: j <= i ? 1 : 0 }} transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }} />
              </span>
            ))}
          </div>
        </div>
      </div>
      <ol className="space-y-2">
        {steps.map((s, j) => (
          <li key={s.label}>
            <button
              type="button"
              onClick={() => {
                setAuto(false);
                setI(j);
              }}
              className={cn("w-full rounded-2xl border p-3.5 text-left transition-[border-color,background-color,transform] duration-300", j === i ? "translate-x-1 border-accent bg-tint" : "border-line hover:border-line-strong")}
            >
              <span className="flex items-center justify-between text-[13px] font-semibold">{s.label}<span className="font-normal text-muted">{s.when}</span></span>
              <span className="mt-1 block text-[13px] text-muted">{s.note}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

type KritikHint = { status: "ok" | "kabur" | "keras" | "kosong"; question: string };
type KritikHints = Record<"worked" | "improve" | "suggestion", KritikHint>;

/** Pertanyaan pancingan dari asisten. Asisten tidak pernah menuliskan isi kritik. */
function AssistantHint({ hint }: { hint: KritikHint }) {
  if (hint.status === "kosong") return null;
  if (hint.status === "ok") return <span className="mt-1 flex items-center gap-1.5 text-[12px] text-success"><Check className="h-3.5 w-3.5" /> Sudah cukup spesifik</span>;
  return (
    <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-1 flex items-start gap-1.5 text-[12px] text-warning">
      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {hint.question}
    </motion.span>
  );
}

const VAGUE = ["bagus", "keren", "mantap", "kurang hidup", "kurang greget", "jelek", "aneh", "nice", "kurang pas"];

function KritikTab({ karya: k }: { karya: Karya }) {
  const run = useAuthAction();
  const user = useSession((s) => s.user);
  const completeStep = useSession((s) => s.completeStep);
  const toast = useUI((s) => s.toast);
  const [form, setForm] = useState({ worked: "", improve: "", suggestion: "" });
  const [sent, setSent] = useState<typeof form | null>(null);
  const [useful, setUseful] = useState<Record<number, boolean>>({});
  const vague = (s: string) => VAGUE.find((w) => s.toLowerCase().includes(w));
  const [hints, setHints] = useState<KritikHints | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkedFor, setCheckedFor] = useState("");
  const snapshot = JSON.stringify(form);
  const canCheck = Object.values(form).some((v) => v.trim().length >= 8) && snapshot !== checkedFor;
  // Hanya berjalan saat tombol ditekan: tidak ada panggilan AI otomatis saat mengetik.
  const askAssistant = async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/ai/kritik", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ karyaId: k.id, ...form }) });
      if (!res.ok) throw new Error(String(res.status));
      setHints((await res.json()) as KritikHints);
      setCheckedFor(snapshot);
    } catch {
      toast({ title: "Asisten sedang tidak tersedia", body: "Penanda kalimat kabur tetap berjalan di perangkatmu." });
    } finally {
      setChecking(false);
    }
  };
  const fields = [
    ["worked", "Berhasil", "Apa yang sudah bekerja dengan baik?"],
    ["improve", "Bisa lebih baik", "Bagian mana yang bisa diperbaiki? Sebut lokasinya."],
    ["suggestion", "Satu saran", "Satu langkah konkret yang bisa dicoba."],
  ] as const;
  const filled = form.worked.trim() && form.improve.trim() && form.suggestion.trim();
  return (
    <div className="space-y-4">
      {k.critiques.map((c, i) => (
        <motion.article key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.4, ease: [0.2, 0, 0, 1] }} className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-[12px] font-bold text-white">{i + 1}</span>
            <Avatar handle={c.author} size={30} />
            <p className="text-[13.5px]"><CreatorLink handle={c.author} /> <span className="text-muted">· {c.when}</span></p>
            {(c.useful || useful[i]) && <Pill tone="success" className="ml-auto"><Check className="h-3 w-3" /> Berguna</Pill>}
          </div>
          <dl className="mt-4 grid gap-3 text-[14.5px] sm:grid-cols-3">
            <div><dt className="eyebrow text-success">Berhasil</dt><dd className="mt-1.5">{c.worked}</dd></div>
            <div><dt className="eyebrow text-warning">Bisa lebih baik</dt><dd className="mt-1.5">{c.improve}</dd></div>
            <div><dt className="eyebrow text-accent">Satu saran</dt><dd className="mt-1.5">{c.suggestion}</dd></div>
          </dl>
          {!c.useful && !useful[i] && k.owner === "raka" && (
            <button type="button" onClick={() => setUseful((u) => ({ ...u, [i]: true }))} className="mt-4 text-[13px] font-semibold text-accent">Tandai berguna</button>
          )}
        </motion.article>
      ))}

      {sent ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-[var(--radius-lg)] border border-success/30 bg-success/5 p-5">
          <p className="flex items-center gap-2 font-semibold text-success"><Check className="h-4 w-4" /> Kritikmu terkirim ke {findCreator(k.owner)?.name.split(" ")[0]}</p>
          <p className="mt-1 text-[13.5px] text-muted">Kalau ditandai berguna, kamu dapat Signal Kritik Berguna di {CRAFT_LABEL[k.craft]}.</p>
        </motion.div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run({ type: "kritik", karyaId: k.id, to: findCreator(k.owner)?.name ?? "" }, () => {
              setSent(form);
              completeStep("kritik");
              toast({ title: "Kritik terkirim ✓", tone: "success" });
            });
          }}
          className="rounded-[var(--radius-lg)] border border-line bg-surface p-5"
        >
          <div className="flex items-center justify-between">
            <p className="heading-3">Beri kritik terstruktur</p>
            <span className="flex items-center gap-1 text-[12px] text-muted"><Sparkles className="h-3.5 w-3.5 text-accent" /> Asisten kritik menyarankan, tidak menuliskan</span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {fields.map(([key, label, ph]) => {
              const v = vague(form[key]);
              return (
                <label key={key} className="block">
                  <span className="eyebrow text-muted">{label}</span>
                  <textarea
                    value={form[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    onFocus={() => !user && run({ type: "kritik", karyaId: k.id, to: findCreator(k.owner)?.name ?? "" })}
                    placeholder={ph}
                    rows={4}
                    className={cn("mt-1.5 w-full resize-none rounded-[var(--radius-sm)] border bg-bg p-3 text-[14px] outline-none transition-colors focus:border-accent", v ? "border-warning" : "border-line")}
                  />
                  {v && (
                    <span className="mt-1 flex items-start gap-1.5 text-[12px] text-warning">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> &ldquo;{v}&rdquo; masih kabur. Bagian mana yang membuatnya terasa begitu?
                    </span>
                  )}
                  {hints && snapshot === checkedFor && <AssistantHint hint={hints[key]} />}
                </label>
              );
            })}
          </div>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-[12px] text-faint">Tidak ada tombol &ldquo;tulis kritik untukku&rdquo;. Itu disengaja.</span>
            <span className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" disabled={!canCheck || checking} icon={<Sparkles className="h-3.5 w-3.5" />} onClick={askAssistant}>{checking ? "Membaca…" : "Periksa kejelasan"}</Button>
              <Button type="submit" disabled={!filled}>Kirim kritik</Button>
            </span>
          </div>
        </form>
      )}
    </div>
  );
}

function Comments({ karya: k }: { karya: Karya }) {
  const run = useAuthAction();
  const [body, setBody] = useState("");
  const mine = useSession((s) => s.comments[k.id]) ?? NO_COMMENTS;
  const addComment = useSession((s) => s.addComment);
  const owner = findCreator(k.owner);
  return (
    <section id="komentar" className="mt-12 scroll-mt-24">
      <h2 className="heading-2">Obrolan <span className="tabular text-faint">{k.comments.length + mine.length}</span></h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!body.trim()) return;
          run({ type: "komentar", karyaId: k.id, to: owner?.name ?? "", body }, () => {
            addComment(k.id, body);
            setBody("");
          });
        }}
        className="mt-4 flex gap-3"
      >
        <Avatar handle={DEMO_HANDLE} size={36} />
        <div className="flex flex-1 items-center gap-2 rounded-full border border-line bg-surface p-1.5 pl-4 focus-within:border-accent">
          <label htmlFor="tulis-komentar" className="sr-only">Tulis komentar</label>
          <input id="tulis-komentar" value={body} onChange={(e) => setBody(e.target.value)} placeholder={`Satu hal yang kusuka dari karya ${owner?.name.split(" ")[0]}…`} className="h-9 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint" />
          <Button size="sm" type="submit" disabled={!body.trim()}>Kirim</Button>
        </div>
      </form>
      <ul className="mt-6 space-y-5">
        {([...k.comments, ...mine.map((m) => ({ author: DEMO_HANDLE, body: m.body, when: "baru saja" }))] as Comment[]).map((c, i) => (
          <motion.li key={i} initial={c.author === DEMO_HANDLE ? { opacity: 0, y: 10, scale: 0.98 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 30 }} className="flex gap-3">
            <Avatar handle={c.author} size={36} />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px]">
                <CreatorLink handle={c.author} /> <span className="text-muted">· {c.when}</span>
                {c.atMs != null && <span className="tabular ml-2 rounded bg-tint px-1.5 py-0.5 text-[11px] font-semibold text-accent-soft-fg">{formatDuration(c.atMs / 1000)}</span>}
              </p>
              <p className="mt-1 text-[15px] leading-relaxed">{c.body}</p>
              {c.replies?.map((r, j) => (
                  <div key={j} className="mt-3 flex gap-2.5 border-l-2 border-line pl-3">
                    <Avatar handle={r.author} size={26} />
                    <div>
                      <p className="text-[13px]"><CreatorLink handle={r.author} /> <span className="text-muted">· {r.when}</span></p>
                      <p className="text-[14.5px]">{r.body}</p>
                    </div>
                  </div>
                ))}
            </div>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

// ── Panel kanan ─────────────────────────────────────────────────────
function SidePanel({ karya: k }: { karya: Karya }) {
  const owner = findCreator(k.owner)!;
  const run = useAuthAction();
  const appreciated = useSession((s) => s.appreciated.includes(k.id));
  const saved = useSession((s) => s.rak.includes(k.id));
  const following = useSession((s) => s.following.includes(k.owner));
  const toggle = useSession((s) => s.toggle);
  const toast = useUI((s) => s.toast);
  const ruang = k.ruang ? findRuang(k.ruang) : undefined;
  const jam = k.jam ? findJam(k.jam) : undefined;
  const first = owner.name.split(" ")[0];
  const [burst, setBurst] = useState(0);
  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <Link href={`/@${k.owner}`}><Avatar handle={k.owner} size={46} /></Link>
        <div className="min-w-0 flex-1">
          <CreatorLink handle={k.owner} className="text-[15px]" />
          <p className="truncate text-[12.5px] text-muted">{owner.role} · {owner.city}</p>
        </div>
        <Button size="sm" variant={following ? "secondary" : "outline"} onClick={() => run({ type: "ikuti", handle: k.owner, to: owner.name }, () => toggle("following", k.owner))}>
          {following ? "Diikuti" : "Ikuti"}
        </Button>
      </div>
      {owner.statuses.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{owner.statuses.slice(0, 2).map((s) => <StatusChip key={s} status={s} />)}</div>}
      <OwnerLinks handle={k.owner} links={owner.links} name={owner.name} />
      {k.credits && (
        <div className="mt-4 rounded-2xl bg-sunken p-3 text-[13px]">
          <p className="eyebrow text-faint">Kredit</p>
          {k.credits.map((c) => (
            <p key={c.handle} className="mt-1.5 flex items-center gap-2"><Avatar handle={c.handle} size={20} /><CreatorLink handle={c.handle} /> <span className="text-muted">· {c.role}</span></p>
          ))}
        </div>
      )}
      <h1 className="mt-5 text-[1.55rem] font-medium leading-tight tracking-[-0.02em]">{k.title}</h1>
      <p className="mt-1 text-[13px] text-muted">{CRAFT_LABEL[k.craft]} · {k.sub}</p>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() =>
            run({ type: "apresiasi", karyaId: k.id, to: first }, () => {
              if (!useSession.getState().appreciated.includes(k.id)) setBurst((b) => b + 1);
              toggle("appreciated", k.id);
            })
          }
          className={cn("relative col-span-2 flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-colors", appreciated ? "bg-tint text-accent-soft-fg" : "bg-accent text-on-accent hover:bg-accent-hover")}
        >
          <Burst fire={burst} />
          <motion.span key={String(appreciated)} initial={{ scale: 0.5, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 15 }}>
            <CrossIcon className="h-5 w-5" filled={appreciated} />
          </motion.span>
          {appreciated ? `Diapresiasi · ${first} akan tahu` : "Apresiasi"}
        </motion.button>
        <Button variant="outline" icon={<Bookmark className={cn("h-4 w-4", saved && "fill-current text-accent")} />} onClick={() => run({ type: "simpan-rak", karyaId: k.id, title: k.title }, () => toggle("rak", k.id))}>
          {saved ? "Di Rak" : "Rak"}
        </Button>
        <Button variant="outline" icon={<Coffee className="h-4 w-4" />} onClick={() => toast({ title: "Traktir lewat QRIS", body: "Pembayaran (Midtrans/Xendit) disimulasikan di showcase ini." })}>
          Traktir
        </Button>
        <Button
          variant="ghost"
          className="col-span-2"
          icon={<Share2 className="h-4 w-4" />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href);
            } catch {}
            toast({ title: "Tautan disalin ✓" });
          }}
        >
          Bagikan
        </Button>
      </div>
      <p className="mt-3 text-center text-[11.5px] text-faint">Jumlah apresiasi hanya dilihat kreator. Tidak ada papan skor.</p>

      {(ruang || jam) && (
        <div className="mt-5 space-y-2 border-t border-line pt-4 text-[13.5px]">
          {ruang && <Link href={`/ruang/${ruang.slug}`} className="flex justify-between hover:text-accent"><span className="text-muted">Ada di Ruang</span><b>{ruang.name}</b></Link>}
          {jam && <Link href={`/jam/${jam.slug}`} className="flex justify-between hover:text-accent"><span className="text-muted">Entri</span><b>Jam #{jam.number} · {jam.theme}</b></Link>}
        </div>
      )}
      {k.format === "buku" && <ButtonLink href={`/imersif/buku/${k.id}`} className="mt-4 w-full" variant="inverse">Buka sebagai buku ▸</ButtonLink>}
      {k.format === "dunia" && <ButtonLink href={`/imersif/dunia/${k.dunia?.manifestId}`} className="mt-4 w-full" glow>Masuk Zavora Adventure ▸</ButtonLink>}
    </div>
  );
}

function OwnerLinks({ handle, links, name }: { handle: string; links: SocialLinks | undefined; name: string }) {
  const resolved = useCreatorLinks(handle, links);
  if (!resolved.length) return null;
  return (
    <div className="mt-3 flex items-center gap-1">
      {resolved.map(([p, url]) => (
        <a key={p} href={url} target="_blank" rel="noopener noreferrer me" aria-label={`${name} di ${SOCIAL[p].label}`} title={SOCIAL[p].label} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-ink">
          <SocialIcon platform={p} className="h-4 w-4" />
        </a>
      ))}
    </div>
  );
}

/** Titik Silang (plan/12 §3.2): karya beda disiplin dengan rasa sama, beserta alasannya. */
function TitikSilangPanel({ source, crossings }: { source: Karya; crossings: ReturnType<typeof titikSilang> }) {
  const play = usePlayer((s) => s.play);
  const current = usePlayer((s) => s.current);
  const playing = usePlayer((s) => s.playing);
  const run = useAuthAction();
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-lg)] border border-accent/25 bg-[linear-gradient(170deg,var(--surface-tint),var(--surface)_45%)] p-5">
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 100 100" className="h-10 w-10" aria-hidden>
          <motion.path d={SYMBOL_BOTTOM} fill="var(--accent)" initial={{ x: -22, y: 12 }} animate={{ x: 0, y: 0 }} transition={{ duration: 1.2, ease: [0.3, 0, 0, 1] }} />
          <motion.path d={SYMBOL_TOP} fill="var(--accent)" fillOpacity=".4" initial={{ x: 22, y: -12 }} animate={{ x: 0, y: 0 }} transition={{ duration: 1.2, ease: [0.3, 0, 0, 1] }} />
        </svg>
        <div>
          <p className="font-semibold">Bertemu di titik silang</p>
          <p className="text-[12px] text-muted">Disiplin lain, rasa yang sama</p>
        </div>
      </div>
      <ul className="mt-4 space-y-2.5">
        {crossings.map((c, i) => {
          const isAudio = c.karya.format === "gelombang";
          const on = current?.id === c.karya.id && playing;
          return (
            <motion.li key={c.karya.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 + i * 0.08 }} className="rounded-2xl border border-line bg-surface p-3">
              <div className="flex items-center gap-3">
                <Link href={`/k/${c.karya.id}`} className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                  {c.karya.format === "halaman" ? (
                    <span className="flex h-full w-full items-center justify-center bg-[#fdfcf8] font-display text-xl text-[#12131a]">Aa</span>
                  ) : (
                    <KaryaArt karya={c.karya} ratio={1} fit="cover" className="h-full w-full" grain={false} />
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/k/${c.karya.id}`} className="block truncate text-[14px] font-semibold hover:text-accent">{c.karya.title}</Link>
                  <p className="truncate text-[12px] text-muted">{CRAFT_LABEL[c.karya.craft]} · {findCreator(c.karya.owner)?.name} · {findCreator(c.karya.owner)?.city}</p>
                </div>
                {isAudio && (
                  <button type="button" onClick={() => play(c.karya)} aria-label={`Putar ${c.karya.title}`} className={cn("inline-flex h-9 w-9 items-center justify-center rounded-full", on ? "bg-accent text-on-accent" : "bg-tint text-accent")}>
                    <Headphones className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1">
                <span className="text-[11px] font-semibold text-muted">Cocok karena:</span>
                {c.reasons.map((r) => <span key={r} className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent-soft-fg">{r}</span>)}
                <span className="tabular ml-auto text-[11px] text-faint">{Math.round(c.score * 100)}%</span>
              </div>
            </motion.li>
          );
        })}
      </ul>
      <Button
        variant="secondary"
        className="mt-4 w-full"
        onClick={() => run({ type: "lamar-crew", crew: "ep-senja", crewTitle: `kolaborasi dengan ${findCreator(crossings[0]?.karya.owner ?? "")?.name ?? ""}`, role: "Kolaborator" })}
      >
        Ajak kolaborasi
      </Button>
      <p className="mt-3 text-[11px] leading-relaxed text-faint">
        Dari Spektrum Rasa, bukan popularitas. Rasa &ldquo;{source.title}&rdquo;: {topDims(source.rasa).map(rasaLabel).join(", ")}. <Link href="/piagam-ai" className="underline">Piagam AI</Link>
      </p>
    </div>
  );
}
