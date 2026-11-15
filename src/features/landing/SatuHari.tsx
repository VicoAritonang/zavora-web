"use client";

import Link from "next/link";
import { AnimatePresence, motion, useMotionTemplate, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { ArrowRight, Heart } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Countdown } from "@/components/feed/CommunityCards";
import { Avatar } from "@/components/ui/primitives";
import { crews, jams } from "@/lib/data/community";
import { getKarya, karya } from "@/lib/data/karya";
import { cn } from "@/lib/utils";

/**
 * "Satu hari di Zavora": cerita yang digerakkan scroll. Panggungnya menempel
 * (sticky) selama empat layar; langit bergeser dari pagi ke malam, matahari
 * melintas lalu bulan terbit, jam berjalan, dan tiap babak membuka satu fitur
 * yang biasa dipakai kreator di jam itu.
 */

const SKY_TOP = ["#ffcfb3", "#7fb9ff", "#4a2b8f", "#07050d"];
const SKY_BOTTOM = ["#fff3e4", "#e4f1ff", "#ff9d6b", "#1c1533"];
const STOPS = [0.08, 0.36, 0.64, 0.92];

function useBab() {
  const jam = jams[0];
  const ep = crews.find((c) => c.slug === "ep-senja") ?? crews[0];
  const open = ep.roles.filter((r) => !r.filledBy);
  return [
    {
      jam: "07.00",
      waktu: "Pagi",
      title: "Posting karya, disapa manusia.",
      body: "Sketsa setengah jadi pun boleh. Yang membalas kreator lain, bukan algoritma, dan feed-nya punya akhir.",
      href: "/buat",
      cta: "Posting karya pertamamu",
    },
    {
      jam: "12.30",
      waktu: "Siang",
      title: "Temukan Crew-mu.",
      body: `${ep.title} mencari ${open.map((r) => r.title).join(", ") || "anggota"}. Proyek yang lebih besar dari dirimu sendiri dimulai dari satu slot peran.`,
      href: `/crew/${ep.slug}`,
      cta: `Lihat Crew ${ep.title}`,
    },
    {
      jam: "16.45",
      waktu: "Sore",
      title: "Ikut Trends minggu ini.",
      body: `Tema #${jam.number} “${jam.theme}”. ${jam.entries} entri dari ${jam.crafts} craft berbeda, semua dimulai dari brief yang sama.`,
      href: `/jam/${jam.slug}`,
      cta: "Ikut trend ini",
    },
    {
      jam: "21.00",
      waktu: "Malam",
      title: "Berkarya bareng, sampai larut.",
      body: "Masuk Studio: meja kerja, perpustakaan, meja diskusi, dan ruang meeting virtual. Diam-diam fokus, tapi tidak sendirian.",
      href: "/studio-hours",
      cta: "Masuk ke studio",
    },
  ];
}

export function SatuHari() {
  const ref = useRef<HTMLElement>(null);
  const bab = useBab();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [i, setI] = useState(0);
  useMotionValueEvent(p, "change", (v) => setI(Math.max(0, Math.min(3, Math.floor(v * 4)))));

  const top = useTransform(p, STOPS, SKY_TOP);
  const bottom = useTransform(p, STOPS, SKY_BOTTOM);
  const sky = useMotionTemplate`linear-gradient(180deg, ${top}, ${bottom})`;
  const ink = useTransform(p, [0.46, 0.54], ["#12131a", "#fbfaf7"]);
  const stars = useTransform(p, [0.6, 0.85], [0, 1]);
  // Matahari melengkung di langit atas (tidak lewat di belakang teks), lalu tenggelam di kanan; bulan naik sesudahnya.
  const sunX = useTransform(p, [0, 0.7], ["34%", "92%"]);
  const sunY = useTransform(p, [0, 0.35, 0.7], ["24%", "9%", "72%"]);
  const sunO = useTransform(p, [0.6, 0.72], [1, 0]);
  const moonY = useTransform(p, [0.66, 0.95], ["80%", "12%"]);
  const moonO = useTransform(p, [0.66, 0.78], [0, 1]);
  const clock = useTransform(p, (v) => {
    const mins = Math.round((6.5 + Math.min(1, Math.max(0, v)) * 16) * 60);
    return `${String(Math.floor(mins / 60)).padStart(2, "0")}.${String(mins % 60).padStart(2, "0")}`;
  });

  const go = (n: number) => {
    const el = ref.current;
    if (!el) return;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + span * ((n + 0.5) / 4), behavior: "smooth" });
  };

  const b = bab[i];
  return (
    <section ref={ref} data-jev="landing-satu-hari" aria-label="Satu hari di Zavora" className="relative h-[360vh] lg:h-[420vh]">
      <motion.div className="sticky top-0 flex h-dvh flex-col overflow-hidden" style={{ backgroundImage: sky, color: ink }}>
        <Stars opacity={stars} />
        <motion.span aria-hidden className="pointer-events-none absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#fff6d6_0%,#ffd27a_38%,rgba(255,170,90,0)_70%)] sm:h-36 sm:w-36" style={{ left: sunX, top: sunY, opacity: sunO }} />
        <motion.span aria-hidden className="pointer-events-none absolute right-[14%] h-14 w-14 -translate-y-1/2 rounded-full bg-[#f4f1ff] shadow-[0_0_60px_18px_rgba(201,184,255,0.35)] sm:h-20 sm:w-20" style={{ top: moonY, opacity: moonO }}>
          <span className="absolute right-2 top-3 h-3 w-3 rounded-full bg-black/5" />
          <span className="absolute bottom-4 left-4 h-2 w-2 rounded-full bg-black/5" />
        </motion.span>
        <Skyline night={i === 3} />

        <div className="relative mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-6 px-4 pb-24 pt-20 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-20">
          <div className="lg:col-span-5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.18em] opacity-60">Satu hari di Zavora</p>
            <motion.p className="tabular mt-3 font-display text-[clamp(3.4rem,9vw,6.5rem)] font-light leading-none tracking-[-0.04em]">{clock}</motion.p>
            <div className="relative mt-5 min-h-[190px] sm:min-h-[200px]">
              <AnimatePresence mode="wait">
                <motion.div key={i} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}>
                  <p className="text-[13px] font-semibold opacity-60">{b.waktu}</p>
                  <h2 className="mt-1 text-[clamp(1.6rem,3.4vw,2.5rem)] font-medium leading-[1.08] tracking-[-0.025em]">{b.title}</h2>
                  <p className="mt-3 max-w-md text-[15px] leading-relaxed opacity-75">{b.body}</p>
                  <Link href={b.href} className={cn("group mt-5 inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-semibold shadow-lg transition-transform hover:-translate-y-0.5", i >= 2 ? "bg-[#fbfaf7] text-[#12131a]" : "bg-[#12131a] text-[#fbfaf7]")}>
                    {b.cta}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="relative flex h-[min(46vh,440px)] items-center justify-center lg:col-span-7 lg:h-[min(62vh,520px)]">
            <AnimatePresence mode="wait">
              <motion.div key={i} className="absolute inset-0 flex items-center justify-center" initial={{ opacity: 0, scale: 0.94, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -16 }} transition={{ duration: 0.45, ease: [0.3, 0, 0, 1] }}>
                {i === 0 && <ScenePagi />}
                {i === 1 && <SceneSiang />}
                {i === 2 && <SceneSore />}
                {i === 3 && <SceneMalam />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <nav aria-label="Babak hari" className="absolute inset-x-0 bottom-5 flex justify-center gap-1.5 px-4">
          {bab.map((x, n) => (
            <button key={x.waktu} type="button" onClick={() => go(n)} aria-current={n === i ? "step" : undefined} className={cn("flex h-9 items-center gap-2 rounded-full px-3 text-[12.5px] font-semibold transition-all duration-300", n === i ? "bg-current/15 opacity-100 ring-1 ring-current/25" : "opacity-55 hover:opacity-90")}>
              <span className={cn("h-1.5 rounded-full bg-current transition-all duration-300", n === i ? "w-5" : "w-1.5")} />
              {x.waktu}
            </button>
          ))}
        </nav>
      </motion.div>
    </section>
  );
}

/** Acak tapi tetap (seed), dihitung sekali saat modul dimuat: sama di server dan klien. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const STARS = (() => {
  const r = seeded(11);
  return Array.from({ length: 70 }, () => ({ x: r() * 100, y: r() * 62, d: r() * 4, size: 1 + r() * 1.8 }));
})();

const BLOCKS = (() => {
  const r = seeded(5);
  let x = 0;
  const out: { x: number; w: number; h: number; win: boolean[] }[] = [];
  while (x < 100) {
    const w = 4 + r() * 7;
    const h = 8 + r() * 22;
    out.push({ x, w, h, win: Array.from({ length: 6 }, () => r() > 0.45) });
    x += w + 0.6;
  }
  return out;
})();

function Stars({ opacity }: { opacity: MotionValue<number> }) {
  const stars = STARS;
  return (
    <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ opacity }}>
      {stars.map((st, n) => (
        <span key={n} className="absolute rounded-full bg-white motion-safe:animate-[twinkle_3s_ease-in-out_infinite]" style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.size, height: st.size, animationDelay: `${st.d}s` }} />
      ))}
    </motion.div>
  );
}

/** Siluet atap kota kecil di bawah; jendelanya menyala di malam hari. */
function Skyline({ night }: { night: boolean }) {
  const blocks = BLOCKS;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[16vh] transition-opacity duration-700" style={{ opacity: night ? 0.9 : 0.07 }}>
      {blocks.map((bl, n) => (
        <span key={n} className="absolute bottom-0 rounded-t-[3px] bg-current" style={{ left: `${bl.x}%`, width: `${bl.w}%`, height: `${bl.h * 3}%`, color: night ? "#120d24" : "currentColor" }}>
          {night && (
            <span className="absolute inset-x-[18%] top-[14%] grid grid-cols-2 gap-[14%]">
              {bl.win.map((on, k) => (
                <span key={k} className={cn("aspect-square rounded-[1px] transition-colors duration-700", on ? "bg-[#f2c46d] shadow-[0_0_6px_#f2c46d]" : "bg-white/5")} style={{ transitionDelay: `${(n * 37 + k * 90) % 900}ms` }} />
              ))}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

// ── Babak-babak ─────────────────────────────────────────────────────

const glass = "rounded-[1.6rem] border border-white/40 bg-white/55 shadow-[0_40px_80px_-40px_rgba(30,20,80,0.55)] backdrop-blur-xl dark:border-white/40";

function ScenePagi() {
  const k = getKarya("k-gadis-payung")!;
  const replies = [
    { h: "nadia", t: "Warnanya hangat banget 🧡" },
    { h: "raka", t: "Payungnya bikin mata langsung fokus" },
    { h: "sari", t: "Boleh tahu brush-nya?" },
  ];
  return (
    <div className="relative w-[min(78vw,340px)] text-[#12131a]">
      <div className={cn(glass, "p-2.5")}>
        <KaryaArt karya={k} ratio={4 / 3} fit="cover" className="aspect-[4/3] w-full rounded-[1.1rem]" grain={false} />
        <div className="flex items-center justify-between px-2 pb-1 pt-3">
          <div>
            <p className="text-[14px] font-semibold">{k.title}</p>
            <p className="text-[12px] opacity-60">baru saja diposting</p>
          </div>
          <motion.span initial={{ scale: 0.6 }} animate={{ scale: [0.6, 1.25, 1] }} transition={{ delay: 0.5, duration: 0.6 }} className="flex items-center gap-1 rounded-full bg-[#6b35ff] px-2.5 py-1 text-[12px] font-semibold text-white">
            <Heart className="h-3.5 w-3.5 fill-current" /> 24
          </motion.span>
        </div>
      </div>
      <ul className="absolute -right-4 top-6 hidden w-[230px] space-y-2 sm:block lg:-right-40">
        {replies.map((r, n) => (
          <motion.li key={r.h} initial={{ opacity: 0, x: 16, scale: 0.9 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ delay: 0.35 + n * 0.45, type: "spring", stiffness: 240, damping: 20 }} className={cn(glass, "flex items-center gap-2 !rounded-2xl px-3 py-2 text-[12.5px]")}>
            <Avatar handle={r.h} size={24} />
            <span className="min-w-0"><b className="font-semibold capitalize">{r.h}</b> <span className="opacity-75">{r.t}</span></span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function SceneSiang() {
  const ep = crews.find((c) => c.slug === "ep-senja") ?? crews[0];
  return (
    <div className={cn(glass, "w-[min(82vw,420px)] p-5 text-[#12131a]")}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-55">Crew · {ep.status}</p>
          <p className="mt-1 text-[1.3rem] font-semibold tracking-[-0.02em]">{ep.title}</p>
        </div>
        <Avatar handle={ep.owner} size={38} />
      </div>
      <p className="mt-2 line-clamp-2 text-[13px] opacity-70">{ep.goal}</p>
      <ul className="mt-4 space-y-2">
        {ep.roles.slice(0, 4).map((r, n) => (
          <motion.li key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + n * 0.12 }} className="flex items-center gap-3 rounded-xl bg-white/60 px-3 py-2.5">
            {r.filledBy ? (
              <Avatar handle={r.filledBy} size={28} />
            ) : (
              <motion.span animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 1.8, delay: n * 0.2 }} className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-dashed border-[#6b35ff] text-[#6b35ff]">+</motion.span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold">{r.title}</span>
              <span className="block truncate text-[11.5px] opacity-60">{r.filledBy ? "terisi" : r.beginnerFriendly ? "terbuka · ramah pemula" : "terbuka"}</span>
            </span>
            {!r.filledBy && <span className="rounded-full bg-[#6b35ff] px-3 py-1 text-[11.5px] font-semibold text-white">Lamar</span>}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function SceneSore() {
  const jam = jams[0];
  const entries = karya.filter((k) => k.jam === jam.slug).slice(0, 5);
  return (
    <div className="relative flex w-full flex-col items-center text-[#12131a]">
      <div className="relative h-[200px] w-[min(80vw,420px)] sm:h-[240px]">
        {entries.map((k, n) => {
          const mid = (entries.length - 1) / 2;
          return (
            <motion.span
              key={k.id}
              className="absolute left-1/2 top-2 w-[34%] origin-bottom overflow-hidden rounded-2xl bg-white p-1 shadow-[0_30px_50px_-24px_rgba(40,10,60,0.6)]"
              initial={{ rotate: 0, x: "-50%", y: 30, opacity: 0 }}
              animate={{ rotate: (n - mid) * 11, x: `calc(-50% + ${(n - mid) * 34}%)`, y: Math.abs(n - mid) * 12, opacity: 1 }}
              transition={{ delay: 0.15 + n * 0.08, type: "spring", stiffness: 140, damping: 16 }}
            >
              <KaryaArt karya={k} ratio={4 / 5} fit="cover" className="aspect-[4/5] w-full rounded-xl" grain={false} />
            </motion.span>
          );
        })}
      </div>
      <div className={cn(glass, "relative -mt-2 flex items-center gap-4 px-5 py-3")}>
        <span className="text-[12px] font-semibold uppercase tracking-[0.14em] opacity-60">#{jam.number} {jam.theme}</span>
        <Countdown hours={jam.endsInHours} compact className="text-[1.15rem] font-semibold" />
      </div>
    </div>
  );
}

function SceneMalam() {
  const cells = useMemo(() => Array.from({ length: 24 }, (_, n) => ({ on: (n * 7) % 5 !== 0, d: (n * 53) % 1200 })), []);
  const people = ["dita", "raka", "laras", "bima", "sekar", "galih"];
  return (
    <div className="w-[min(84vw,440px)] rounded-[1.6rem] border border-white/10 bg-[#0f0b1e]/80 p-5 text-[#fbfaf7] shadow-[0_40px_90px_-30px_rgba(107,53,255,0.6)] backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-[12.5px] font-semibold text-[#5fd3a2]">
          <span className="h-2 w-2 rounded-full bg-[#5fd3a2] motion-safe:animate-[pulse-dot_2s_infinite]" /> 214 sedang fokus
        </p>
        <span className="tabular rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold">18:42</span>
      </div>
      <div className="mt-4 grid grid-cols-6 gap-2">
        {cells.map((c, n) => (
          <motion.span
            key={n}
            className="relative aspect-[4/5] rounded-md border border-white/5"
            initial={{ backgroundColor: "rgba(255,255,255,0.03)", boxShadow: "0 0 0 rgba(242,196,109,0)" }}
            animate={c.on ? { backgroundColor: "rgba(242,196,109,0.22)", boxShadow: "0 0 14px rgba(242,196,109,0.35)" } : {}}
            transition={{ delay: 0.2 + c.d / 1000, duration: 0.6 }}
          >
            {n < people.length && (
              <span className="absolute inset-x-0 bottom-1 flex justify-center">
                <Avatar handle={people[n]} size={18} />
              </span>
            )}
          </motion.span>
        ))}
      </div>
      <p className="mt-4 text-[12.5px] text-white/55">Meja kerja · Perpustakaan · Meja diskusi · Ruang meeting</p>
    </div>
  );
}
