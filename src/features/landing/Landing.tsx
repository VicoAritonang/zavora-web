"use client";

import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Sparkles, Volume2, VolumeX } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Logo, LightOrb, ZavoraSymbol } from "@/components/brand/Brand";
import { GlassKey } from "@/components/brand/GlassKey";
import { LogoHidup } from "@/components/brand/LogoHidup";
import { LampCord } from "@/components/theme/LampCord";
import { Countdown } from "@/components/feed/CommunityCards";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { AvatarStack, Chip } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/motion";
import { Button, ButtonLink } from "@/components/ui/Button";
import { MoodPad } from "@/features/mood/MoodPad";
import { FloatingKarya, Greeting, ROLL, RollingWord, usePointerField, useRolling, useStageTilt } from "./HeroExtras";
import { SatuHari } from "./SatuHari";
import { useJev } from "@/features/jev/store";
import { crews, jams, learnRequests, peluang, ruang } from "@/lib/data/community";
import { getKarya, karya } from "@/lib/data/karya";
import { CRAFT_CHIPS, CRAFT_LABEL } from "@/lib/core/labels";
import { moodName, moodPoint, moodRank } from "@/lib/core/rasa";
import type { Craft } from "@/lib/core/types";
import { usePlayer } from "@/lib/stores/player";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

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
  { href: "/jam", label: "Trends", jev: "nav-jam" },
  { href: "/belajar", label: "Belajar", jev: "nav-belajar" },
  { href: "/peluang", label: "Peluang", jev: "nav-peluang" },
];

/**
 * Landing: sedikit kata, banyak pintu. Pengunjung langsung bisa menyentuh
 * sesuatu (chip craft, tuts kaca, Mood Pad, slider proses) dan setiap ubin
 * di "Mau ke mana dulu?" adalah jalan masuk ke fitur aslinya.
 */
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
        <SatuHari />
        <Doors />
        <MoodSection />
        <Showcase craft={craft} />
        <ProcessSection />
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
        <div className="ml-auto flex items-center gap-2 self-stretch">
          <LampCord />
          <button
            type="button"
            onClick={() => useJev.getState().setOpen(true)}
            className="hidden h-10 items-center gap-2 rounded-full border border-line px-3.5 text-[13px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink md:flex"
          >
            <Sparkles className="h-4 w-4 text-accent" /> Zavai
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
  const roll = ROLL[useRolling(ROLL.length)];
  // Chip yang dipilih menang; bila belum memilih, cahaya mengikuti kata yang sedang bergulir.
  const shown = craft ? (ROLL.find((r) => r.craft === craft) ?? { craft, word: CRAFT_LABEL[craft].toLowerCase() }) : roll;
  const glow = CRAFT_GLOW[shown.craft] ?? "#c9b8ff";
  const field = usePointerField();
  return (
    <section data-jev="landing-hero" className="relative" onPointerMove={field.onPointerMove} onPointerLeave={field.onPointerLeave}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-70 transition-[background] duration-700" style={{ background: `radial-gradient(520px circle at var(--hx, 70%) var(--hy, 30%), ${glow}33, transparent 70%)` }} />
      <LightOrb className="-right-40 -top-40 h-[720px] w-[720px]" />
      <LightOrb tone="b" className="-left-60 top-60 h-[520px] w-[520px] opacity-60" />
      <div className="relative mx-auto grid max-w-[1280px] items-center gap-6 px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:grid-cols-12 lg:gap-6 lg:px-8 lg:pb-20 lg:pt-12">
        <div className="min-w-0 lg:col-span-6">
          <Greeting />
          <h1 className="mt-6 font-display text-[clamp(3.1rem,8vw,6.2rem)] font-light leading-[0.94] tracking-[-0.035em]">
            {["Berkarya.", "Bertemu.", "Tumbuh."].map((w, i) => (
              <motion.span
                key={w}
                className={cn("block", i === 2 && "italic text-accent")}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, delay: i * 0.12, ease: [0.3, 0, 0, 1] }}
              >
                {w}
              </motion.span>
            ))}
          </h1>
          <RollingWord word={shown.word} color={glow} />
          <p className="mt-3 max-w-md text-[16px] leading-relaxed text-muted sm:text-[17px]">Pamerkan karya dan prosesnya, temukan Crew, ikut Trends, lalu berkarya bareng di Studio sampai larut.</p>
          <div className="mt-8">
            <p className="mb-3 text-[13px] font-semibold text-ink">Aku suka:</p>
            <div className="flex max-w-[560px] flex-wrap gap-2" role="group" aria-label="Pilih craft yang kamu suka">
              {CRAFT_CHIPS.slice(0, 9).map((c) => (
                <Chip key={c.id} as="button" active={craft === c.id} onClick={() => onPick(c.id)} className="h-9 px-3.5 text-[13.5px]">
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink href={craft ? `/jelajah?craft=${craft}` : "/jelajah"} size="lg" glow trailing={<ArrowRight className="h-4 w-4" />}>
              Mulai menjelajah
            </ButtonLink>
            <Button
              variant="outline"
              size="lg"
              icon={<Sparkles className="h-4 w-4" />}
              onClick={() => {
                useJev.getState().setOpen(false);
                window.dispatchEvent(new CustomEvent("jev:run", { detail: "ini tempat apa?" }));
              }}
            >
              Tur 30 detik
            </Button>
          </div>
          <LivePulse />
        </div>

        <div className="relative order-first lg:order-none lg:col-span-6">
          <KeyStage glow={glow} field={field} />
        </div>
      </div>
    </section>
  );
}

/**
 * Panggung tuts kaca. Kacanya ditulis sebagai cahaya (transparan): di tema
 * gelap ia melayang langsung di atas halaman; di tema terang ia berdiri di
 * panggung malam supaya cahaya studionya tetap terbaca.
 */
function KeyStage({ glow, field }: { glow: string; field: ReturnType<typeof usePointerField> }) {
  const [failed, setFailed] = useState(false);
  const tilt = useStageTilt(field.sx, field.sy);
  return (
    <motion.div className="relative mx-auto aspect-square w-full max-w-[300px] sm:max-w-[420px] lg:max-w-[540px]" style={{ ...tilt, transformPerspective: 1200 }}>
      <FloatingKarya sx={field.sx} sy={field.sy} />
      <div aria-hidden className="absolute inset-[14%] rounded-full blur-3xl transition-[background] duration-1000" style={{ background: `radial-gradient(circle, ${glow}88, transparent 70%)` }} />
      {failed ? (
        <LogoHidup glow={glow} />
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, delay: 0.2, ease: [0.3, 0, 0, 1] }}
          className="absolute inset-[3%] overflow-hidden rounded-[2.5rem] bg-night shadow-[0_50px_100px_-40px_rgba(107,53,255,0.6)] ring-1 ring-black/5 dark:bg-transparent dark:shadow-none dark:ring-0"
        >
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_58%,rgba(107,53,255,0.28),transparent_70%)] dark:bg-none" />
          <GlassKey size={420} onFail={() => setFailed(true)} />
        </motion.div>
      )}
    </motion.div>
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

// ── 2. Pintu: semua fitur sebagai jalan masuk ───────────────────────
function Door({
  href,
  title,
  line,
  className,
  dark,
  jev,
  children,
}: {
  href: string;
  title: string;
  line: string;
  className?: string;
  dark?: boolean;
  jev?: string;
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      data-jev={jev}
      className={cn(
        "group relative flex min-h-[180px] flex-col justify-end overflow-hidden rounded-[var(--radius-lg)] border p-5 transition-[transform,box-shadow,border-color] duration-500 ease-[var(--ease-emphasized)] hover:-translate-y-1 hover:shadow-lg",
        dark ? "border-white/10 bg-night text-paper" : "border-line bg-surface hover:border-line-strong",
        className,
      )}
    >
      {children}
      <div className="relative">
        <p className="flex items-center gap-1.5 text-[1.15rem] font-semibold tracking-[-0.01em]">
          {title}
          <ArrowUpRight className="h-4 w-4 -translate-x-1 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
        </p>
        <p className={cn("mt-0.5 text-[13.5px]", dark ? "text-white/60" : "text-muted")}>{line}</p>
      </div>
    </Link>
  );
}

function Doors() {
  const jam = jams[0];
  const jelajah = ["k-gadis-payung", "f-bromo-kaldera", "v-senja-jogja", "l-ikat-macan", "k-kamasan-rama", "a-tongkonan"].map((id) => getKarya(id)).filter((k): k is NonNullable<typeof k> => !!k);
  const trend = karya.filter((k) => k.jam === jam.slug).slice(0, 3);
  const openRoles = crews.reduce((n, c) => n + c.roles.filter((r) => !r.filledBy).length, 0);
  return (
    <section data-jev="landing-pintu" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <Reveal className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="display-lg">Mau ke mana dulu?</h2>
        <p className="text-[15px] text-muted">Pilih satu pintu. Tidak perlu daftar.</p>
      </Reveal>
      <div className="mt-10 grid auto-rows-[minmax(180px,auto)] grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Door href="/jelajah" title="Jelajah" line="Semua karya, semua format" className="col-span-2 row-span-2 min-h-[380px]">
          <div className="absolute inset-0 grid grid-cols-3 gap-1 p-1 transition-transform duration-[1.2s] ease-[var(--ease-emphasized)] group-hover:scale-[1.04]">
            {jelajah.map((k) => (
              <KaryaArt key={k.id} karya={k} ratio={1} fit="cover" className="h-full w-full rounded-[10px]" grain={false} />
            ))}
          </div>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-surface via-surface/70 to-transparent" />
        </Door>

        <Door href="/galaksi" title="Galaksi" line="Karya sebagai rasi bintang" dark className="col-span-2">
          <StarField />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        </Door>

        <Door href="/jam" title="Trends" line={`#${jam.number} “${jam.theme}”`}>
          <div className="absolute inset-x-5 top-5 flex items-start justify-between">
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success motion-safe:animate-[pulse-dot_2s_infinite]" /> Live
            </span>
            <span className="flex -space-x-3">
              {trend.map((k, i) => (
                <span key={k.id} className="h-9 w-9 overflow-hidden rounded-lg border-2 border-surface transition-transform duration-500 group-hover:-translate-y-1" style={{ transitionDelay: `${i * 50}ms` }}>
                  <KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} />
                </span>
              ))}
            </span>
          </div>
          <Countdown hours={jam.endsInHours} className="relative mb-2 text-[1.7rem] font-light tracking-tight" />
        </Door>

        <Door href="/studio-hours" title="Studio Hours" line="Berkarya bareng, diam-diam" jev="landing-studio">
          <div className="absolute inset-x-5 top-5">
            <p className="tabular font-display text-[2.6rem] font-light leading-none">214</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-success motion-safe:animate-[pulse-dot_2s_infinite]" /> sedang fokus sekarang
            </p>
          </div>
        </Door>

        <Door href="/imersif/dunia/rumah-dago" title="Masuki rumah" line="Arsitektur yang bisa dijelajahi" dark className="col-span-2">
          <KaryaArt karya={getKarya("w-rumah-dago")!} ratio={2} fit="cover" className="absolute inset-0 h-full w-full transition-transform duration-[1.5s] group-hover:scale-105" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        </Door>

        <Door href="/imersif/buku/b-kos-angker" title="Baca komik" line="Halaman yang bisa dibalik" dark>
          <div className="absolute left-1/2 top-5 h-[112px] w-[78px] -translate-x-1/2 transition-transform duration-700 [transform:perspective(600px)_rotateY(-22deg)] group-hover:[transform:perspective(600px)_rotateY(-38deg)_translateY(-4px)]">
            <Artwork scene="night-window" seed={13} palette={["#0b0817", "#2f2750", "#f2c46d", "#ef8354", "#c9b8ff"]} ratio={78 / 112} fit="cover" className="h-full w-full shadow-[10px_16px_30px_rgba(0,0,0,0.6)]" />
          </div>
        </Door>

        <Door href="/ruang" title="Ruang" line={`${ruang.length} komunitas kecil, ada host-nya`} jev="landing-ruang">
          <div className="absolute inset-x-5 top-5 flex gap-1.5">
            {ruang.slice(0, 4).map((r) => (
              <span key={r.slug} className="h-8 w-8 rounded-full transition-transform duration-500 group-hover:scale-110" style={{ background: `hsl(${r.hue} 70% 88%)` }} />
            ))}
          </div>
        </Door>

        <Door href="/crew" title="Crew" line={`${openRoles} slot peran terbuka`} jev="landing-crew">
          <div className="absolute inset-x-5 top-5 flex items-center gap-2">
            <AvatarStack handles={["raka", "dita", "tara"]} size={30} />
            <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-dashed border-accent text-accent">+</span>
          </div>
        </Door>

        <Door href="/belajar" title="Belajar" line={`${learnRequests.length} orang minta diajari`}>
          <p className="absolute inset-x-5 top-5 font-display text-[1.25rem] italic leading-snug text-accent">&ldquo;Ajarin aku…&rdquo;</p>
        </Door>

        <Door href="/peluang" title="Peluang" line={`${peluang.length} kerja, komisi, open call`}>
          <p className="absolute inset-x-5 top-5 truncate text-[13px] font-semibold text-muted">{peluang[0].title} · {peluang[0].fee}</p>
        </Door>

        <Link
          href="/buat"
          className="group relative flex min-h-[180px] flex-col justify-between overflow-hidden rounded-[var(--radius-lg)] bg-accent p-5 text-on-accent transition-[transform,box-shadow] duration-500 ease-[var(--ease-emphasized)] hover:-translate-y-1 hover:shadow-glow"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-2xl font-light transition-transform duration-500 group-hover:rotate-90">+</span>
          <span>
            <span className="block text-[1.15rem] font-semibold tracking-[-0.01em]">Posting karyamu</span>
            <span className="mt-0.5 block text-[13.5px] opacity-75">Dibalas manusia, bukan algoritma</span>
          </span>
        </Link>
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

// ── 3. Mood Pad ─────────────────────────────────────────────────────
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
    <section className="relative border-y border-line bg-surface/60 py-16 lg:py-24">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute left-1/4 top-1/3 h-[560px] w-[560px] rounded-full blur-[110px] transition-[background] duration-700"
          style={{ background: `radial-gradient(circle, hsl(${hue} 90% ${70 + m.y * 6}% / ${0.32 + (m.y + 1) * 0.12}), transparent 65%)` }}
        />
      </div>
      <div className="relative mx-auto grid max-w-[1280px] gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-4">
          <h2 className="display-lg">Geser perasaanmu.</h2>
          <p className="mt-4 text-[16px] text-muted">Karya dan lagu menyusun ulang dirinya.</p>
          <div className="mt-8 max-w-[340px]">
            <MoodPad value={m} onChange={setM} onCommit={commit} />
          </div>
          <button type="button" onClick={() => setSound((s) => !s)} aria-pressed={sound} className="mt-3 inline-flex items-center gap-2 text-[13px] font-semibold text-muted hover:text-ink">
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} Suara {sound ? "nyala" : "mati"}
          </button>
        </div>
        <div className="lg:col-span-8">
          <LayoutGroup>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {ranked.map((k, i) => {
                const p = moodPoint(k.rasa);
                return (
                  <motion.li key={k.id} layout transition={{ type: "spring", stiffness: 260, damping: 30 }} className={cn(i === 0 && "rounded-[var(--radius-md)] ring-2 ring-accent ring-offset-4 ring-offset-bg")}>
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

// ── 4. Karya pilihan (mengikuti chip craft) ─────────────────────────
const SHOWCASE = ["w-endurance", "f-bromo-kaldera", "m-gamelan-kraton-1", "p-kecak-api", "l-ikat-macan", "v-senja-jogja", "a-tongkonan", "k-kamasan-rama"];

function Showcase({ craft }: { craft: Craft | null }) {
  const list = useMemo(() => {
    if (!craft) return SHOWCASE.map((id) => getKarya(id)!);
    const pool = karya.filter((k) => k.craft === craft || (craft === "ilustrasi" && k.craft === "komik"));
    const inPool = new Set(pool);
    const rest = karya.filter((k) => !inPool.has(k));
    return [...pool, ...rest].filter((k) => k.format !== "panel").slice(0, 8);
  }, [craft]);
  return (
    <section data-jev="landing-karya" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="display-lg">Karya minggu ini</h2>
        <p className="text-[15px] text-muted">
          {craft ? (
            <>
              Disaring untuk <b className="text-ink">{CRAFT_LABEL[craft]}</b>.
            </>
          ) : (
            "Pilih craft di atas untuk menyaring."
          )}
        </p>
      </div>
      <div className="mt-10 columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-6">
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
      <div className="mt-4 flex justify-center">
        <ButtonLink href="/jelajah" variant="outline" trailing={<ArrowRight className="h-4 w-4" />}>
          Jelajah semua karya
        </ButtonLink>
      </div>
    </section>
  );
}

// ── 5. Proses ───────────────────────────────────────────────────────
function ProcessSection() {
  const k = getKarya("k-gadis-payung")!;
  const [pos, setPos] = useState(55);
  const steps = k.jejak!;
  const idx = Math.min(steps.length - 1, Math.floor((pos / 100) * steps.length));
  return (
    <section className="bg-night py-16 text-paper lg:py-24" data-theme="dark">
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-5">
          <h2 className="display-lg">Proses juga karya.</h2>
          <p className="mt-4 text-[16px] text-white/60">Geser gambarnya. Lihat &ldquo;Gadis Payung&rdquo; tumbuh dari sketsa.</p>
          <div className="mt-8 flex flex-wrap gap-2">
            {steps.map((s, i) => (
              <span key={s.label} className={cn("rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-colors duration-300", i === idx ? "border-lavender/60 bg-lavender text-night" : i < idx ? "border-lavender/30 text-lavender" : "border-white/10 text-white/45")}>
                {s.label}
              </span>
            ))}
          </div>
          <p className="mt-4 min-h-[3em] text-[14px] text-white/55">{steps[idx].note}</p>
        </div>
        <div className="lg:col-span-7">
          <div className="relative mx-auto aspect-[4/5] max-w-[480px] select-none overflow-hidden rounded-[var(--radius-lg)] shadow-[0_40px_100px_-30px_rgba(107,53,255,0.5)]">
            <KaryaArt karya={k} stage={0.2} fit="cover" className="absolute inset-0 h-full w-full" />
            <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
              <KaryaArt karya={k} stage={steps[idx].stage} fit="cover" className="absolute inset-0 h-full w-full" />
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

// ── 6. Penutup (Dark Zavora) ────────────────────────────────────────
function Closing() {
  const openGate = useUI((s) => s.openGate);
  return (
    <section data-theme="dark" className="relative overflow-hidden bg-night py-24 text-paper lg:py-36">
      <div aria-hidden className="absolute left-1/2 top-1/2 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(107,53,255,0.45),transparent_62%)] blur-3xl" />
      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
        <ZavoraSymbol className="mx-auto h-20 w-20" sizes="160px" />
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
          <p className="mt-4 text-[13px] font-semibold">
            Creators <span className="text-accent">•</span> Community <span className="text-accent">•</span> Opportunities
          </p>
        </div>
        {[
          ["Produk", [["Jelajah", "/jelajah"], ["Galaksi", "/galaksi"], ["Ruang", "/ruang"], ["Trends", "/jam"], ["Studio Hours", "/studio-hours"]]],
          ["Kolaborasi", [["Crew", "/crew"], ["Belajar", "/belajar"], ["Peluang", "/peluang"], ["Buat karya", "/buat"]]],
          ["Zavora", [["Piagam AI", "/piagam-ai"], ["Tentang showcase", "/tentang"], ["Kebijakan", "/piagam-ai"]]],
        ].map(([h, links]) => (
          <div key={h as string}>
            <p className="eyebrow text-faint">{h as string}</p>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              {(links as string[][]).map(([l, href]) => (
                <li key={l}>
                  <Link href={href} className="quiet-link text-muted hover:text-ink">
                    {l}
                  </Link>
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
