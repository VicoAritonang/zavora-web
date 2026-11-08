"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Headphones, Minus, Orbit, Plus, Sparkles, Volume2, VolumeX } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { Logo, LightOrb, ZavoraSymbol } from "@/components/brand/Brand";
import { Countdown } from "@/components/feed/CommunityCards";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { Avatar, AvatarStack, Chip, Eyebrow, Pill } from "@/components/ui/primitives";
import { Button, ButtonLink } from "@/components/ui/Button";
import { MoodPad } from "@/features/mood/MoodPad";
import { useJev } from "@/features/jev/store";
import { crews, jams, learnRequests, ruang } from "@/lib/data/community";
import { findCreator } from "@/lib/data/creators";
import { getKarya, karya } from "@/lib/data/karya";
import { CRAFT_CHIPS, CRAFT_LABEL, formatCount } from "@/lib/core/labels";
import { moodName, moodPoint, moodRank } from "@/lib/core/rasa";
import type { Craft } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { usePlayer } from "@/lib/stores/player";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn, hasWebGL, onIdle, prefersReducedMotion } from "@/lib/utils";

const LogoHidup = dynamic(() => import("@/features/three/LogoHidup"), {
  ssr: false,
  loading: () => <StaticSymbol />,
});

function StaticSymbol() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <ZavoraSymbol className="h-[46%] w-[46%] drop-shadow-[0_20px_60px_rgba(107,53,255,0.45)]" />
    </div>
  );
}

const CRAFT_GLOW: Partial<Record<Craft, string>> = {
  ilustrasi: "#c9b8ff",
  musik: "#ffb38a",
  game: "#7bd8b4",
  desain: "#b9a4ff",
  foto: "#f2c46d",
  tulisan: "#f0d9c8",
  komik: "#ff9ab0",
  arsitektur: "#a8d5b0",
  film: "#8fc6ff",
  tech: "#9ef0d0",
  "3d": "#d0b8ff",
  kriya: "#9bb4ff",
  performa: "#ffa98a",
};

const NAV = [
  { href: "/jelajah", label: "Jelajah", jev: "nav-jelajah" },
  { href: "/galaksi", label: "Galaksi", jev: "nav-galaksi" },
  { href: "/ruang", label: "Ruang", jev: "nav-ruang" },
  { href: "/jam", label: "Jam", jev: "nav-jam" },
  { href: "/belajar", label: "Belajar", jev: "nav-belajar" },
  { href: "/peluang", label: "Peluang", jev: "nav-peluang" },
];

export function Landing() {
  const [craft, setCraft] = useState<Craft | null>(null);
  const setGuestCrafts = useSession((s) => s.setGuestCrafts);
  const pick = (c: Craft) => {
    const next = craft === c ? null : c;
    setCraft(next);
    setGuestCrafts(next ? [next] : []);
  };
  return (
    <div className="relative overflow-x-clip">
      <MarketingNav />
      <main id="konten">
        <Hero craft={craft} onPick={pick} />
        <MoodSection />
        <Showcase craft={craft} />
        <ProcessSection />
        <RuangSection />
        <CrewSection />
        <BelajarSection />
        <SignalSection />
        <StorySection />
        <ImmersiveSection />
        <PenikmatSection />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}

function MarketingNav() {
  const openGate = useUI((s) => s.openGate);
  const user = useSession((s) => s.user);
  return (
    <header className="glass sticky top-0 z-50 border-b border-line/70">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Zavora, halaman utama">
          <Logo />
        </Link>
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} data-jev={n.jev} className="rounded-full px-3 py-2 text-[14px] font-medium text-muted transition-colors hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => useJev.getState().setOpen(true)}
            className="hidden h-10 items-center gap-2 rounded-full border border-line px-3.5 text-[13px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink md:flex"
          >
            <Sparkles className="h-4 w-4 text-accent" /> Tanya Jev
            <span className="rounded border border-line px-1 font-mono text-[10px]">Ctrl K</span>
          </button>
          {user ? (
            <ButtonLink href="/beranda" size="sm">Ke beranda</ButtonLink>
          ) : (
            <>
              <button type="button" onClick={() => openGate({ type: "ikuti", handle: "nadia", to: "komunitas Zavora" })} className="hidden h-10 rounded-full px-3 text-sm font-semibold sm:block">
                Masuk
              </button>
              <Button size="sm" data-jev="cta-gabung-nav" onClick={() => openGate({ type: "gabung-ruang", slug: "ilustrasi-karakter", name: "pertamamu" })}>
                Gabung
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

// ── 1. Hero ─────────────────────────────────────────────────────────
function Hero({ craft, onPick }: { craft: Craft | null; onPick: (c: Craft) => void }) {
  const [reduced, setReduced] = useState(false);
  const [enhance, setEnhance] = useState(false);
  useEffect(() => {
    setReduced(prefersReducedMotion());
    return onIdle(() => setEnhance(true), 1500);
  }, []);
  const jam = jams[0];
  const jamEntries = karya.filter((k) => k.jam === jam.slug);
  return (
    <section data-jev="landing-hero" className="relative">
      <LightOrb className="-right-40 -top-40 h-[720px] w-[720px]" />
      <LightOrb tone="b" className="-left-60 top-60 h-[520px] w-[520px] opacity-60" />
      <div className="relative mx-auto grid max-w-[1280px] items-center gap-4 px-4 pb-16 pt-4 sm:gap-10 sm:pt-10 sm:px-6 lg:grid-cols-12 lg:gap-6 lg:px-8 lg:pb-24 lg:pt-16">
        <div className="min-w-0 lg:col-span-7">
          <Eyebrow>Untuk kreator Indonesia</Eyebrow>
          <h1 className="mt-6 font-display text-[clamp(3.1rem,8.4vw,6.4rem)] font-light leading-[0.94] tracking-[-0.035em]">
            <motion.span className="block" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.3, 0, 0, 1] }}>
              Berkarya.
            </motion.span>
            <motion.span className="block" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.12, ease: [0.3, 0, 0, 1] }}>
              Bertemu.
            </motion.span>
            <motion.span className="block italic text-accent" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.24, ease: [0.3, 0, 0, 1] }}>
              Tumbuh.
            </motion.span>
          </h1>
          <p className="mt-7 max-w-xl text-[17px] leading-relaxed text-muted sm:text-[18px]">
            Tempat ilustrator, musisi, developer, penulis, arsitek, dan kamu yang menikmati karya mereka bertemu di titik silang. Dihargai karena bukti, bukan jumlah followers.
          </p>
          <div className="mt-8">
            <p className="mb-3 text-[13px] font-semibold text-ink">Aku suka:</p>
            <div className="flex max-w-[600px] flex-wrap gap-2" role="group" aria-label="Pilih craft yang kamu suka">
              {CRAFT_CHIPS.slice(0, 9).map((c) => (
                <Chip key={c.id} as="button" active={craft === c.id} onClick={() => onPick(c.id)} className="h-9 px-3.5 text-[13.5px]">
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink href={craft ? `/jelajah?craft=${craft}` : "/jelajah"} size="lg" glow trailing={<ArrowRight className="h-4 w-4" />}>
              Mulai menjelajah
            </ButtonLink>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                const s = useJev.getState();
                s.setOpen(false);
                window.dispatchEvent(new CustomEvent("jev:run", { detail: "ini tempat apa?" }));
              }}
            >
              Lihat cara kerjanya
            </Button>
          </div>
          <LivePulse />
        </div>

        <div className="relative order-first lg:order-none lg:col-span-5">
          <div className="relative mx-auto aspect-square w-full max-w-[260px] sm:max-w-[380px] lg:max-w-[520px]">
            <div aria-hidden className="absolute inset-[12%] rounded-full blur-3xl transition-[background] duration-1000" style={{ background: `radial-gradient(circle, ${craft ? (CRAFT_GLOW[craft] ?? "#c9b8ff") : "#c9b8ff"}99, transparent 70%)` }} />
            {reduced || !enhance || !hasWebGL() ? <StaticSymbol /> : <LogoHidup glow={craft ? (CRAFT_GLOW[craft] ?? "#c9b8ff") : "#c9b8ff"} energy={craft === "musik" || craft === "game" ? 0.7 : 0.3} />}
          </div>
          {/* Komponen produk asli: Jam yang sedang berlangsung */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.2, duration: 0.8, ease: [0.3, 0, 0, 1] }}
            className="relative mx-auto -mt-6 hidden w-[min(100%,330px)] sm:block sm:-mt-24 sm:ml-auto sm:mr-0 rounded-[var(--radius-lg)] border border-line bg-surface/95 p-4 shadow-lg backdrop-blur sm:-mt-28 lg:-ml-10 lg:mr-auto"
          >
            <div className="flex items-center justify-between">
              <p className="eyebrow text-muted">Jam #{jam.number} · &ldquo;{jam.theme}&rdquo;</p>
              <span className="flex items-center gap-1.5 rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent-soft-fg">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Berlangsung
              </span>
            </div>
            <Countdown hours={jam.endsInHours} className="mt-2 text-[1.6rem] font-light tracking-tight" />
            <div className="mt-3 grid grid-cols-4 gap-1">
              {jamEntries.slice(0, 4).map((k) => (
                <Link key={k.id} href={`/k/${k.id}`} className="aspect-square overflow-hidden rounded-md">
                  <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full" grain={false} />
                </Link>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between text-[12.5px]">
              <span className="tabular text-muted">{formatCount(jam.entries)} entri · {jam.crafts} craft</span>
              <Link href={`/jam/${jam.slug}`} className="font-semibold text-accent">Lihat entri →</Link>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function LivePulse() {
  const events = [
    <>
      <b>Dita</b> membuka slot Vokalis di Crew <b>EP Senja</b>
    </>,
    <>
      <b>214 kreator</b> sedang di Studio Hours
    </>,
    <>
      <b>Sari</b> memposting karya pertamanya 🌱 dan disapa 6 orang
    </>,
    <>
      <b>Nadia</b> memberi kritik berguna ke <b>Raka</b>
    </>,
    <>
      <b>Galih</b> merilis Kos Angker bab 4
    </>,
  ];
  return (
    <div className="mt-10 flex max-w-xl items-center gap-3 overflow-hidden rounded-full border border-line bg-surface/70 py-2 pl-3 pr-1 backdrop-blur" aria-label="Aktivitas komunitas">
      <span className="flex shrink-0 items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-success">
        <span className="h-2 w-2 rounded-full bg-success motion-safe:animate-[pulse-dot_2s_infinite]" /> Live
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
        <div className="flex w-max gap-8 whitespace-nowrap text-[13px] text-muted motion-safe:animate-[ticker_40s_linear_infinite]">
          {[...events, ...events].map((e, i) => (
            <span key={i}>{e}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── 2. Mood Pad ─────────────────────────────────────────────────────
function MoodSection() {
  const [m, setM] = useState({ x: 0.35, y: -0.45 });
  const [sound, setSound] = useState(true);
  const play = usePlayer((s) => s.play);
  const current = usePlayer((s) => s.current);
  const pool = useMemo(() => karya.filter((k) => !["repo", "studi-kasus"].includes(k.format)), []);
  const ranked = useMemo(() => moodRank(pool, m.x, m.y).slice(0, 9), [pool, m.x, m.y]);
  const songs = useMemo(() => karya.filter((k) => k.format === "gelombang"), []);
  const hue = 250 - ((m.x + 1) / 2) * 230;
  const commit = (v: { x: number; y: number }) => {
    if (!sound) return;
    const best = moodRank(songs, v.x, v.y)[0];
    if (best && current?.id !== best.id) play(best, 24);
  };
  return (
    <section className="relative border-y border-line bg-surface/60 py-20 lg:py-28">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute left-1/4 top-1/3 h-[560px] w-[560px] rounded-full blur-[110px] transition-[background] duration-700"
          style={{ background: `radial-gradient(circle, hsl(${hue} 90% ${70 + m.y * 6}% / ${0.32 + (m.y + 1) * 0.12}), transparent 65%)` }}
        />
      </div>
      <div className="relative mx-auto grid max-w-[1280px] gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-4">
          <Eyebrow>01 · Rasakan</Eyebrow>
          <h2 className="mt-5 display-lg">Geser perasaanmu. Komunitasnya menyusun ulang dirinya.</h2>
          <p className="mt-5 text-[16px] leading-relaxed text-muted">
            Tidak perlu mengetik, tidak perlu login. Spektrum Rasa membaca ilustrasi, lagu, dan tulisan dalam satu bahasa yang sama, jadi kamu bisa menjelajah dengan rasa.
          </p>
          <div className="mt-8 max-w-[340px]">
            <MoodPad value={m} onChange={setM} onCommit={commit} />
          </div>
          <button type="button" onClick={() => setSound((s) => !s)} aria-pressed={sound} className="mt-3 inline-flex items-center gap-2 text-[13px] font-semibold text-muted hover:text-ink">
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} Suara {sound ? "nyala" : "mati"} · lagu yang paling cocok diputar saat kamu melepas titik
          </button>
        </div>
        <div className="lg:col-span-8">
          <LayoutGroup>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {ranked.map((k, i) => {
                const p = moodPoint(k.rasa);
                return (
                  <motion.li key={k.id} layout transition={{ type: "spring", stiffness: 260, damping: 30 }} className={cn(i === 0 && "ring-2 ring-accent ring-offset-4 ring-offset-bg rounded-[var(--radius-md)]")}>
                    <KaryaTile karya={k} showMeta={false} />
                    <p className="mt-1.5 flex items-center justify-between px-0.5 text-[11.5px] text-muted">
                      <span className="truncate font-semibold text-ink">{k.title}</span>
                      <span className="shrink-0">{moodName(p.x, p.y)}</span>
                    </p>
                  </motion.li>
                );
              })}
            </ul>
          </LayoutGroup>
        </div>
      </div>
    </section>
  );
}

// ── 3. Showcase per craft ───────────────────────────────────────────
function Showcase({ craft }: { craft: Craft | null }) {
  const list = useMemo(() => {
    const pool = craft ? karya.filter((k) => k.craft === craft || (craft === "ilustrasi" && k.craft === "komik")) : karya;
    const rest = craft ? karya.filter((k) => !pool.includes(k)) : [];
    return [...pool, ...rest].filter((k) => k.format !== "panel").slice(0, 8);
  }, [craft]);
  return (
    <section data-jev="landing-karya" className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Eyebrow>02 · Karya pilihan minggu ini</Eyebrow>
          <h2 className="mt-5 display-lg max-w-3xl">
            Setiap format punya <span className="italic font-display">wajahnya sendiri</span>.
          </h2>
        </div>
        <p className="max-w-sm text-[15px] text-muted">
          Lagu tampil sebagai suara, tulisan sebagai halaman, rumah sebagai ruang yang bisa dimasuki. {craft ? <>Disaring untuk <b className="text-ink">{CRAFT_LABEL[craft]}</b>.</> : "Pilih craft di atas untuk menyaring."}
        </p>
      </div>
      <div className="mt-12 columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-6">
        <AnimatePresence mode="popLayout">
          {list.map((k, i) => (
            <motion.div
              key={`${craft}-${k.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04, duration: 0.45, ease: [0.2, 0, 0, 1] } }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
              className="break-inside-avoid"
            >
              <KaryaTile karya={k} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="mt-6 flex justify-center">
        <ButtonLink href="/jelajah" variant="outline" trailing={<ArrowRight className="h-4 w-4" />}>
          Jelajah semua karya
        </ButtonLink>
      </div>
    </section>
  );
}

// ── 4. Lihat prosesnya ──────────────────────────────────────────────
function ProcessSection() {
  const k = getKarya("k-gadis-payung")!;
  const [pos, setPos] = useState(55);
  const steps = k.jejak!;
  const idx = Math.min(steps.length - 1, Math.floor((pos / 100) * steps.length));
  return (
    <section className="bg-night py-20 text-paper lg:py-28" data-theme="dark">
      <div className="mx-auto grid max-w-[1280px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-5">
          <Eyebrow className="text-lavender">03 · Proses adalah konten</Eyebrow>
          <h2 className="mt-5 display-lg">Sketsa, WIP, dan coretan juga dihargai.</h2>
          <p className="mt-5 text-[16px] leading-relaxed text-white/65">
            Jejak menyimpan perjalanan sebuah karya. Geser untuk melihat &ldquo;Gadis Payung&rdquo; tumbuh dari thumbnail ke final, lengkap dengan catatan Raka di setiap tahap.
          </p>
          <ol className="mt-8 space-y-3">
            {steps.map((s, i) => (
              <li key={s.label} className={cn("flex gap-4 rounded-2xl border p-4 transition-colors duration-300", i === idx ? "border-lavender/50 bg-white/5" : "border-white/10")}>
                <span className={cn("tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold", i <= idx ? "bg-lavender text-night" : "bg-white/10 text-white/60")}>{i + 1}</span>
                <span>
                  <span className="block font-semibold">{s.label} <span className="font-normal text-white/50">· {s.when}</span></span>
                  <span className="text-[14px] text-white/65">{s.note}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="lg:col-span-7">
          <div className="relative mx-auto aspect-[4/5] max-w-[520px] select-none overflow-hidden rounded-[var(--radius-lg)] shadow-[0_40px_100px_-30px_rgba(107,53,255,0.5)]">
            <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={k.art.ratio} stage={0.2} className="absolute inset-0 h-full w-full" />
            <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
              <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={k.art.ratio} stage={steps[idx].stage} className="absolute inset-0 h-full w-full" />
            </div>
            <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_20px_rgba(255,255,255,0.8)]" style={{ left: `${pos}%` }}>
              <span className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-sm font-bold text-night shadow-lg">⇆</span>
            </div>
            <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-[12px] font-semibold backdrop-blur">{steps[idx].label}</span>
            <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-[12px] font-semibold backdrop-blur">Sketsa</span>
            <input type="range" min={2} max={98} value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Geser untuk melihat tahap proses" className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 5. Ruang ────────────────────────────────────────────────────────
function RuangSection() {
  const run = useAuthAction();
  const joined = useSession((s) => s.joinedRooms);
  const list = ruang.slice(0, 3);
  return (
    <section data-jev="landing-ruang" className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Eyebrow>04 · Ruang</Eyebrow>
          <h2 className="mt-5 display-lg">Ruang kecil, bukan satu obrolan raksasa.</h2>
          <p className="mt-5 text-[16px] leading-relaxed text-muted">Setiap Ruang punya host, aturan, dan thread Sambutan. Karya pertamamu dijamin dibalas manusia dalam 24 jam.</p>
          <svg viewBox="0 0 320 200" className="mt-8 w-full max-w-sm text-accent" aria-hidden>
            {[
              [70, 70, 46],
              [180, 60, 36],
              [250, 120, 42],
              [120, 145, 38],
              [215, 175, 20],
            ].map(([x, y, r], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r={r} fill="var(--surface-tint)" stroke="currentColor" strokeOpacity=".35" />
                {Array.from({ length: 5 }, (_, j) => (
                  <circle key={j} cx={(x + Math.cos(j * 1.3 + i) * r * 0.5).toFixed(2)} cy={(y + Math.sin(j * 1.3 + i) * r * 0.5).toFixed(2)} r="3.5" fill="currentColor" fillOpacity={0.4 + (j % 3) * 0.2} />
                ))}
              </g>
            ))}
            <path d="M110 85 L150 70 M210 75 L230 100 M150 140 L215 125 M240 160 L225 170" stroke="currentColor" strokeOpacity=".3" strokeDasharray="3 4" />
          </svg>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-3">
          {list.map((r) => {
            const t = r.threads[1] ?? r.threads[0];
            const isIn = joined.includes(r.slug);
            return (
              <article key={r.slug} className="flex flex-col rounded-[var(--radius-lg)] border border-line bg-surface p-5 transition-shadow hover:shadow-md">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full text-lg" style={{ background: `hsl(${r.hue} 75% 92%)`, color: `hsl(${r.hue} 55% 40%)` }}>◯</span>
                  <div className="min-w-0">
                    <Link href={`/ruang/${r.slug}`} className="block truncate font-semibold hover:text-accent">{r.name}</Link>
                    <p className="tabular text-[12.5px] text-muted">{r.activeThisWeek} aktif minggu ini</p>
                  </div>
                </div>
                <p className="mt-4 text-[14px] text-muted">{r.description}</p>
                <div className="mt-4 rounded-2xl bg-sunken p-3.5">
                  <p className="eyebrow text-faint">{t.type}</p>
                  <p className="mt-1.5 text-[14px] font-semibold leading-snug">{t.title}</p>
                  <p className="tabular mt-1 text-[12px] text-muted">{t.replies} balasan · {t.lastActive}</p>
                </div>
                <div className="mt-auto flex items-center justify-between pt-5">
                  <span className="flex items-center gap-2 text-[12.5px] text-muted">
                    <AvatarStack handles={r.hosts} size={24} /> Host
                  </span>
                  <Button size="sm" variant={isIn ? "secondary" : "outline"} onClick={() => run({ type: "gabung-ruang", slug: r.slug, name: r.name })}>
                    {isIn ? "✓ Bergabung" : "Gabung"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── 6. Crew ─────────────────────────────────────────────────────────
function CrewSection() {
  const run = useAuthAction();
  const apps = useSession((s) => s.applications);
  return (
    <section data-jev="landing-crew" className="border-y border-line bg-[linear-gradient(180deg,var(--surface-tint),var(--bg))] py-20 lg:py-28">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Eyebrow>05 · Crew yang mencari kamu</Eyebrow>
            <h2 className="mt-5 display-lg max-w-2xl">Bukan cari kerja dulu. Cari teman berkarya.</h2>
          </div>
          <ButtonLink href="/crew" variant="outline" trailing={<ArrowRight className="h-4 w-4" />}>Semua Crew</ButtonLink>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {crews.slice(0, 3).map((c) => (
            <article key={c.slug} className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
              <div className="flex items-center justify-between">
                <Pill tone={c.status === "Merekrut" ? "tint" : "muted"}>{c.status}</Pill>
                <span className="text-[12px] text-muted">{c.nature} · {c.deadline}</span>
              </div>
              <Link href={`/crew/${c.slug}`} className="mt-4 block font-display text-[1.6rem] leading-tight hover:text-accent">{c.title}</Link>
              <p className="mt-2 line-clamp-2 text-[14px] text-muted">{c.goal}</p>
              <ul className="mt-5 space-y-2">
                {c.roles.map((r) => {
                  const applied = apps.some((a) => a.crew === c.slug && a.role === r.title);
                  return (
                    <li key={r.id} className="flex items-center gap-3 text-[13.5px]">
                      {r.filledBy ? <Avatar handle={r.filledBy} size={26} /> : <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full border border-dashed border-accent text-accent">+</span>}
                      <span className={cn("flex-1", !r.filledBy && "font-semibold")}>
                        {r.title}
                        {r.beginnerFriendly && !r.filledBy && <span className="ml-1.5 rounded-full bg-success/12 px-1.5 py-0.5 text-[10.5px] font-semibold text-success">Ramah pemula</span>}
                      </span>
                      {!r.filledBy && (
                        <button type="button" onClick={() => run({ type: "lamar-crew", crew: c.slug, crewTitle: c.title, role: r.title })} className={cn("text-[12.5px] font-semibold", applied ? "text-success" : "text-accent hover:underline")}>
                          {applied ? "✓ Terkirim" : "Lamar"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── 7. Belajar ──────────────────────────────────────────────────────
function BelajarSection() {
  const run = useAuthAction();
  const me = useSession((s) => s.meToo);
  return (
    <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Eyebrow>06 · Belajar bareng</Eyebrow>
          <h2 className="mt-5 display-lg">&ldquo;Ajarin aku…&rdquo; adalah awal yang bagus.</h2>
          <p className="mt-5 text-[16px] text-muted">Minta belajar secara publik. Kalau banyak yang juga mau, mentor membuka sesi. Kritik terstruktur: Berhasil · Bisa Lebih Baik · Satu Saran.</p>
        </div>
        <ul className="divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface lg:col-span-8">
          {learnRequests.slice(0, 4).map((r) => {
            const on = me.includes(r.id);
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-4 p-5">
                <Avatar handle={r.author} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[1.25rem] leading-snug">&ldquo;{r.title}&rdquo;</p>
                  <p className="mt-0.5 text-[12.5px] text-muted">{findCreator(r.author)?.name} · {r.level} · {r.format}</p>
                </div>
                <span className="tabular text-[13px] text-muted"><b className="text-ink">{r.meToo + (on ? 1 : 0)}</b> juga mau</span>
                <Button size="sm" variant={on ? "secondary" : "outline"} onClick={() => run({ type: "aku-juga-mau", id: r.id, title: r.title }, () => useSession.getState().toggle("meToo", r.id))}>
                  {on ? "✓ Aku juga" : "Aku juga mau"}
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

// ── 8. Signal (disclosure grid) ─────────────────────────────────────
const SIGNAL = [
  { t: "Identitas", s: "Siapa kamu, dibangun dari yang kamu kerjakan.", d: "Craft, kota, tools, dan status (Buka Komisi, Cari Crew). Tanpa angka followers di header." },
  { t: "Kontribusi", s: "Karya dan bantuan nyata yang kamu berikan.", d: "Karya, Jejak proses, kritik, jawaban request belajar, dan sambutan untuk pendatang baru." },
  { t: "Signal", s: "Bukti kontribusi yang bisa dilihat orang lain.", d: "“48 kritik berguna di Ilustrasi”, “3 proyek rilis bersama 9 kreator”. Dihitung per craft, tidak bisa dibeli." },
  { t: "Reputasi", s: "Signal yang menumpuk dari waktu ke waktu.", d: "Konsistensi mingguan, bukan viralitas sesaat. Streak bisa dibekukan, karena istirahat itu sehat." },
  { t: "Kepercayaan", s: "Alasan orang mau bekerja denganmu.", d: "Endorsement hanya dari orang yang pernah kerja bareng di Crew atau Peluang." },
  { t: "Koneksi", s: "Bertemu orang yang tepat, bukan orang acak.", d: "Studio menemukan Raka lewat Signal-nya, bukan karena followers-nya. Itu North Star kami." },
];

function SignalSection() {
  const [open, setOpen] = useState<number | null>(2);
  return (
    <section data-jev="landing-signal" className="border-y border-line bg-tint/40 py-20 lg:py-28">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Eyebrow>07 · Signal, bukan followers</Eyebrow>
            <h2 className="mt-5 display-lg">Kamu nggak harus terkenal dulu untuk dihargai.</h2>
          </div>
          <p className="self-end text-[16px] text-muted lg:col-span-5">Reputasi di Zavora dibangun dari bukti. Ringkasan satu kalimat dulu; detail hanya muncul untuk yang kamu pilih.</p>
        </div>
        <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SIGNAL.map((x, i) => {
            const on = open === i;
            return (
              <motion.button
                layout
                key={x.t}
                type="button"
                onClick={() => setOpen(on ? null : i)}
                aria-expanded={on}
                className={cn("rounded-[var(--radius-lg)] border p-6 text-left transition-colors duration-300", on ? "border-accent/50 bg-tint" : "border-line bg-surface hover:border-line-strong")}
              >
                <motion.div layout className="flex items-start justify-between">
                  <span className="tabular eyebrow text-accent">0{i + 1}</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-accent/40 text-accent">{on ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}</span>
                </motion.div>
                <motion.p layout className="mt-4 heading-2 font-normal">{x.t}</motion.p>
                <motion.p layout className="mt-1.5 text-[14px] text-muted">{x.s}</motion.p>
                <AnimatePresence>
                  {on && (
                    <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden text-[14.5px] leading-relaxed text-ink">
                      {x.d}
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── 9. Cerita kreator ───────────────────────────────────────────────
function StorySection() {
  const a = getKarya("k-gadis-payung")!;
  const b = getKarya("m-senja-kaliurang")!;
  const play = usePlayer((s) => s.play);
  const timeline = [
    ["Minggu 1", "Raka memposting WIP “Gadis Payung” dan minta kritik soal tangan."],
    ["3 jam kemudian", "Nadia, host Ruang Ilustrasi Karakter, memberi kritik terstruktur. Ditandai Berguna."],
    ["Minggu 2", "Titik Silang mempertemukan ilustrasinya dengan lagu Dita dari Jogja."],
    ["Minggu 3", "Raka melamar slot Cover Artist di Crew EP Senja, dengan karya sebagai bukti."],
    ["Minggu 6", "EP rilis. Kredit untuk keduanya. Signal Kolaborator pertama Raka."],
  ];
  return (
    <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="grid items-center gap-14 lg:grid-cols-2">
        <div className="relative mx-auto h-[440px] w-full max-w-[520px]">
          <motion.div initial={{ x: -40, rotate: -10, opacity: 0 }} whileInView={{ x: 0, rotate: -6, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.3, 0, 0, 1] }} className="absolute left-0 top-0 w-[62%] overflow-hidden rounded-[var(--radius-md)] border-[6px] border-surface shadow-lg">
            <Artwork scene={a.art.scene} seed={a.art.seed} palette={a.palette} ratio={a.art.ratio} className="block h-auto w-full" />
          </motion.div>
          <motion.div initial={{ x: 40, rotate: 12, opacity: 0 }} whileInView={{ x: 0, rotate: 7, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, delay: 0.15, ease: [0.3, 0, 0, 1] }} className="absolute bottom-0 right-0 w-[56%] overflow-hidden rounded-[var(--radius-md)] border-[6px] border-surface shadow-lg">
            <Artwork scene={b.art.scene} seed={b.art.seed} palette={b.palette} ratio={1} className="block h-auto w-full" />
            <button type="button" onClick={() => play(b)} className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[12.5px] font-semibold text-night shadow">
              <Headphones className="h-4 w-4" /> Dengarkan
            </button>
          </motion.div>
          <ZavoraSymbol className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_10px_30px_rgba(107,53,255,0.6)]" />
        </div>
        <div>
          <Eyebrow>08 · Cerita kreator</Eyebrow>
          <blockquote className="mt-5 font-display text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-[1.15] tracking-[-0.02em]">
            &ldquo;Ilustrator Bandung dan produser Jogja. Kami belum pernah bertemu, tapi karya kami sudah lebih dulu kenalan.&rdquo;
          </blockquote>
          <p className="mt-4 flex items-center gap-2 text-[14px] text-muted">
            <AvatarStack handles={["raka", "dita"]} size={28} /> Raka Pratama & Dita Anjani
          </p>
          <ol className="relative mt-8 space-y-5 border-l border-line pl-6">
            {timeline.map(([w, t]) => (
              <li key={w} className="relative">
                <span className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-accent bg-bg" />
                <p className="eyebrow text-accent">{w}</p>
                <p className="mt-1 text-[15px]">{t}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// ── 10. Masuki karyanya (Galaksi, Buku, Dunia) ──────────────────────
function ImmersiveSection() {
  return (
    <section className="bg-night py-20 text-paper lg:py-28" data-theme="dark">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <Eyebrow className="text-lavender">09 · Mode imersif</Eyebrow>
        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          <h2 className="display-lg lg:col-span-7">Jangan cuma lihat karyanya. Masuki.</h2>
          <p className="self-end text-[16px] text-white/60 lg:col-span-5">Komik dibaca sebagai buku. Rumah dijelajahi dengan matahari sore yang nyata. Seluruh komunitas sebagai rasi bintang.</p>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <Link href="/galaksi" className="group relative h-[380px] overflow-hidden rounded-[var(--radius-lg)] border border-white/10 bg-[#05030b]">
            <StarField />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-6">
              <Orbit className="h-6 w-6 text-lavender" />
              <p className="mt-3 text-[1.4rem] font-medium">Galaksi Karya</p>
              <p className="mt-1 text-[14px] text-white/60">Ribuan karya dikelompokkan berdasarkan rasa. Ukuran bintang = Signal, bukan like.</p>
            </div>
          </Link>
          <Link href="/imersif/buku/b-kos-angker" className="group relative h-[380px] overflow-hidden rounded-[var(--radius-lg)] border border-white/10 bg-[radial-gradient(80%_60%_at_50%_30%,#2a2140,#0b0817)]">
            <div className="absolute left-1/2 top-12 h-[200px] w-[136px] -translate-x-1/2 transition-transform duration-700 [transform:perspective(700px)_rotateY(-22deg)] group-hover:[transform:perspective(700px)_rotateY(-38deg)_translateY(-6px)]">
              <Artwork scene="night-window" seed={13} palette={["#0b0817", "#2f2750", "#f2c46d", "#ef8354", "#c9b8ff"]} ratio={136 / 200} fit="cover" className="h-full w-full shadow-[12px_20px_40px_rgba(0,0,0,0.6)]" />
              <p className="absolute inset-x-0 top-4 text-center font-display text-xl font-black uppercase text-[#f2c46d] drop-shadow-[0_2px_0_#000]">Kos Angker</p>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-6">
              <BookOpen className="h-6 w-6 text-lavender" />
              <p className="mt-3 text-[1.4rem] font-medium">Engine Buku</p>
              <p className="mt-1 text-[14px] text-white/60">Halaman dibalik dengan fisika kertas. Spread, tunggal, atau vertikal untuk webtoon.</p>
            </div>
          </Link>
          <Link href="/imersif/dunia/rumah-dago" className="group relative h-[380px] overflow-hidden rounded-[var(--radius-lg)] border border-white/10">
            <Artwork scene="house" seed={142} palette={["#f3ece2", "#c9a27e", "#6f8f72", "#2f3e46", "#e9c46a"]} ratio={0.9} fit="cover" className="absolute inset-0 h-full w-full transition-transform duration-[1.5s] group-hover:scale-105" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-6 pt-20">
              <span className="text-2xl">☀</span>
              <p className="mt-2 text-[1.4rem] font-medium">Zavora Adventure</p>
              <p className="mt-1 text-[14px] text-white/70">Masuk ke Rumah Tropis Dago. Geser jam ke 16.00 dan lihat cahaya Bandung masuk.</p>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}

function StarField() {
  const stars = useMemo(() => {
    const out: { x: number; y: number; r: number; o: number; c: string }[] = [];
    let s = 7;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 220; i++) {
      const cluster = i % 3;
      const cx = [0.3, 0.68, 0.5][cluster];
      const cy = [0.35, 0.3, 0.62][cluster];
      const a = r() * Math.PI * 2;
      const d = Math.pow(r(), 0.7) * 0.28;
      out.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.7, r: 0.4 + r() * 1.6, o: 0.3 + r() * 0.7, c: ["#c9b8ff", "#ffd6b0", "#9fd8ff"][cluster] });
    }
    return out;
  }, []);
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full transition-transform duration-[2s] group-hover:scale-110" aria-hidden>
      <line x1="30" y1="35" x2="68" y2="30" stroke="#c9b8ff" strokeOpacity=".5" strokeWidth=".2" />
      <line x1="30" y1="35" x2="50" y2="62" stroke="#c9b8ff" strokeOpacity=".35" strokeWidth=".2" />
      {stars.map((s, i) => (
        <circle key={i} cx={(s.x * 100).toFixed(2)} cy={(s.y * 100).toFixed(2)} r={(s.r * 0.35).toFixed(2)} fill={s.c} opacity={s.o.toFixed(2)} />
      ))}
    </svg>
  );
}

// ── 11. Untuk penikmat ──────────────────────────────────────────────
function PenikmatSection() {
  const shelf = karya.filter((k) => k.tags.includes("hujan")).slice(0, 4);
  return (
    <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <Eyebrow>10 · Untuk penikmat juga</Eyebrow>
      <h2 className="mt-5 display-lg max-w-3xl">Tidak berkarya? Kamu tetap warga kelas satu.</h2>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6">
          <div className="relative mx-auto h-40 w-36">
            {shelf.map((k, i) => (
              <div key={k.id} className="absolute inset-0 overflow-hidden rounded-lg border-4 border-surface shadow-md" style={{ transform: `rotate(${(i - 1.5) * 8}deg) translateX(${(i - 1.5) * 8}px)` }}>
                <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={0.9} fit="cover" className="h-full w-full" grain={false} />
              </div>
            ))}
          </div>
          <p className="mt-6 heading-3">Kurasi Rak</p>
          <p className="mt-1.5 text-[14px] text-muted">Rak &ldquo;Semua yang Basah&rdquo; milik Sari diikuti 214 orang. Penikmat adalah kurator.</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6">
          <div className="flex h-40 items-center justify-center">
            <motion.div whileHover={{ scale: 1.08, rotate: -4 }} transition={{ type: "spring", stiffness: 400, damping: 14 }} className="flex h-24 w-24 items-center justify-center rounded-full bg-tint text-accent">
              <svg viewBox="0 0 24 24" className="h-12 w-12" aria-hidden>
                <g transform="rotate(-27 12 12)" fill="currentColor">
                  <ellipse cx="12.6" cy="8.6" rx="8" ry="3.9" opacity=".5" />
                  <ellipse cx="11.4" cy="15.4" rx="8" ry="3.9" />
                </g>
              </svg>
            </motion.div>
          </div>
          <p className="mt-6 heading-3">Apresiasi & Traktir</p>
          <p className="mt-1.5 text-[14px] text-muted">Tidak ada angka like publik. Apresiasimu sampai ke kreator, bukan ke papan skor.</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6">
          <div className="flex h-40 flex-col justify-center gap-2">
            {[
              ["Potret keluarga (digital)", "Rp350rb", "raka"],
              ["Lagu ulang tahun 1 menit", "Rp250rb", "dita"],
              ["Logo warung", "Rp500rb", "tara"],
            ].map(([t, p, h]) => (
              <div key={t} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-[13px]">
                <Avatar handle={h} size={24} />
                <span className="flex-1 truncate">{t}</span>
                <span className="tabular font-semibold">{p}</span>
              </div>
            ))}
          </div>
          <p className="mt-6 heading-3">Pesan komisi</p>
          <p className="mt-1.5 text-[14px] text-muted">Dana ditahan sampai milestone disetujui. QRIS, e-wallet, VA.</p>
        </div>
      </div>
    </section>
  );
}

// ── 12. Penutup (Dark Zavora) ───────────────────────────────────────
function Closing() {
  const openGate = useUI((s) => s.openGate);
  return (
    <section data-theme="dark" className="relative overflow-hidden bg-night py-28 text-paper lg:py-40">
      <div aria-hidden className="absolute left-1/2 top-1/2 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(107,53,255,0.45),transparent_62%)] blur-3xl" />
      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
        <ZavoraSymbol className="mx-auto h-16 w-16" />
        <p className="mt-10 font-display text-[clamp(2.2rem,5.4vw,4.4rem)] font-light leading-[1.05] tracking-[-0.03em]">
          Kamu nggak harus terkenal dulu untuk <span className="italic text-lavender">dihargai</span> di sini.
        </p>
        <div className="mt-12 flex flex-wrap justify-center gap-3">
          <Button size="lg" data-jev="cta-gabung" onClick={() => openGate({ type: "gabung-ruang", slug: "ilustrasi-karakter", name: "pertamamu" })} className="!bg-lavender !text-night hover:!bg-white">
            Gabung gratis
          </Button>
          <ButtonLink href="/jelajah" size="lg" variant="outline" className="border-white/20 text-paper hover:bg-white/10">
            Jelajah dulu
          </ButtonLink>
        </div>
        <p className="mt-6 text-[13px] text-white/45">Gratis. Tanpa iklan yang mengganggu. Karyamu bukan data latih AI.</p>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-5 lg:px-8">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-xs text-[14px] text-muted">Infrastruktur untuk kreator Indonesia: menghubungkan ide, orang, dan peluang.</p>
          <p className="mt-4 text-[13px] font-semibold">Creators <span className="text-accent">•</span> Community <span className="text-accent">•</span> Opportunities</p>
        </div>
        {[
          ["Produk", [["Jelajah", "/jelajah"], ["Galaksi", "/galaksi"], ["Ruang", "/ruang"], ["Jam", "/jam"], ["Studio Hours", "/studio-hours"]]],
          ["Kolaborasi", [["Crew", "/crew"], ["Belajar", "/belajar"], ["Peluang", "/peluang"], ["Buat karya", "/buat"]]],
          ["Zavora", [["Piagam AI", "/piagam-ai"], ["Tentang showcase", "/tentang"], ["Kebijakan", "/piagam-ai"]]],
        ].map(([h, links]) => (
          <div key={h as string}>
            <p className="eyebrow text-faint">{h as string}</p>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              {(links as string[][]).map(([l, href]) => (
                <li key={l}>
                  <Link href={href} className="quiet-link text-muted hover:text-ink">{l}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line py-5 text-center text-[12.5px] text-faint">© 2026 Zavora · Dibuat di Indonesia · Feed kami punya akhir.</div>
    </footer>
  );
}
