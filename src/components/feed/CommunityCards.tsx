"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Headphones, Sparkles } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { Avatar, AvatarStack, Pill } from "@/components/ui/primitives";
import { Button, ButtonLink } from "@/components/ui/Button";
import { findCreator } from "@/lib/data/creators";
import { CRAFT_LABEL, formatCount } from "@/lib/core/labels";
import type { Crew, Jam, Karya, LearnRequest, Peluang, Sesi } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { usePlayer } from "@/lib/stores/player";
import { cn } from "@/lib/utils";
import { useFeedItem } from "./FeedContext";

function Shell({ id, children, className, tone = "default" }: { id: string; children: React.ReactNode; className?: string; tone?: "default" | "accent" | "dark" | "bare" }) {
  const { ref, isActive } = useFeedItem(id);
  return (
    <article
      ref={ref}
      className={cn(
        "rounded-[var(--radius-lg)] transition-[transform,box-shadow] duration-500",
        tone === "default" && "border border-line bg-surface",
        tone === "accent" && "border border-accent/25 bg-[linear-gradient(160deg,var(--surface-tint),var(--surface)_55%)]",
        tone === "dark" && "bg-night text-paper",
        tone === "bare" && "",
        isActive && tone !== "bare" && "-translate-y-0.5 shadow-md",
        className,
      )}
    >
      {children}
    </article>
  );
}

/** Countdown tabular — waktu server sebagai sumber kebenaran. */
export function Countdown({ hours, className, compact }: { hours: number; className?: string; compact?: boolean }) {
  const [end] = useState(() => Date.now() + hours * 3600_000);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const left = Math.max(0, (end - (now ?? end - hours * 3600_000)) / 1000);
  const d = Math.floor(left / 86400);
  const h = Math.floor((left % 86400) / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = Math.floor(left % 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  if (compact) return <span className={cn("tabular", className)}>{d > 0 ? `${d}h ` : ""}{pad(h)}:{pad(m)}:{pad(s)}</span>;
  return (
    <span className={cn("tabular inline-flex items-baseline gap-1", className)} role="timer" aria-label={`Sisa ${d} hari ${h} jam ${m} menit`}>
      {d > 0 && (
        <>
          <span>{d}</span>
          <span className="text-[0.45em] font-semibold uppercase tracking-wider opacity-60">h</span>
        </>
      )}
      <span>{pad(h)}</span>
      <span className="opacity-40">:</span>
      <span>{pad(m)}</span>
      <span className="opacity-40">:</span>
      <span>{pad(s)}</span>
    </span>
  );
}

// ── Orbit (Crew merekrut) ───────────────────────────────────────────
export function OrbitCard({ crew }: { crew: Crew }) {
  const run = useAuthAction();
  const apps = useSession((s) => s.applications);
  const owner = findCreator(crew.owner);
  const open = crew.roles.filter((r) => !r.filledBy);
  return (
    <Shell id={`crew-${crew.slug}`} tone="accent" className="p-5">
      <div className="flex items-center gap-2">
        <Pill>Crew · {crew.status}</Pill>
        <span className="text-[12.5px] text-muted">oleh {owner?.name} · tenggat {crew.deadline}</span>
      </div>
      <div className="relative mx-auto my-5 h-[230px] max-w-sm">
        <svg viewBox="0 0 300 200" className="absolute inset-0 h-full w-full text-lavender" aria-hidden>
          <ellipse cx="150" cy="100" rx="138" ry="70" fill="none" stroke="currentColor" strokeDasharray="2 6" transform="rotate(-14 150 100)" />
          <ellipse cx="150" cy="100" rx="100" ry="46" fill="none" stroke="currentColor" opacity=".45" transform="rotate(10 150 100)" />
        </svg>
        <Link href={`/crew/${crew.slug}`} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <span className="block font-display text-[1.7rem] leading-none">{crew.title}</span>
          <span className="mt-1.5 block text-[12px] text-muted">{crew.crafts.map((c) => CRAFT_LABEL[c]).join(" × ")}</span>
        </Link>
        {crew.roles.map((r, i) => {
          const a = (i / crew.roles.length) * Math.PI * 2 - Math.PI / 2 + 0.3;
          const applied = apps.some((x) => x.crew === crew.slug && x.role === r.title);
          return (
            <motion.div
              key={r.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${(50 + Math.cos(a) * 44).toFixed(2)}%`, top: `${(50 + Math.sin(a) * 40).toFixed(2)}%` }}
              animate={{ y: [0, -3, 0] }}
              transition={{ duration: 4 + i, repeat: Infinity, ease: "easeInOut" }}
            >
              {r.filledBy ? (
                <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 text-[11.5px] font-semibold shadow-sm">
                  <Avatar handle={r.filledBy} size={22} />
                  {r.title}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => run({ type: "lamar-crew", crew: crew.slug, crewTitle: crew.title, role: r.title })}
                  className={cn(
                    "rounded-full border border-dashed px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors",
                    applied ? "border-success bg-success/10 text-success" : "border-accent bg-surface text-accent hover:bg-tint",
                  )}
                >
                  {applied ? "✓ " : "+ "}
                  {r.title}
                  {r.beginnerFriendly && !applied && <span className="ml-1 text-[10px] opacity-75">· pemula ok</span>}
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
      <p className="text-[14px] text-muted">{crew.goal}</p>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-[13px] font-semibold text-accent">{open.length} slot terbuka</span>
        <ButtonLink href={`/crew/${crew.slug}`} variant="secondary" size="sm" trailing={<ArrowRight className="h-4 w-4" />}>
          Lihat Crew
        </ButtonLink>
      </div>
    </Shell>
  );
}

// ── Poster (Jam) ────────────────────────────────────────────────────
export function PosterCard({ jam, karyaList }: { jam: Jam; karyaList: Karya[] }) {
  const run = useAuthAction();
  const joined = useSession((s) => s.jams.includes(jam.slug));
  return (
    <Shell id={`jam-${jam.slug}`} tone="dark" className="relative overflow-hidden p-6">
      <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(107,53,255,0.55),transparent_65%)] blur-2xl" />
      <div className="relative flex items-start justify-between">
        <p className="eyebrow text-lavender">Jam {jam.kind} · {jam.crafts} craft</p>
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#5fd3a2]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#5fd3a2] motion-safe:animate-[pulse-dot_2s_infinite]" /> Berlangsung
        </span>
      </div>
      <div className="relative mt-4 flex items-end gap-4">
        <span className="font-display text-[5.5rem] font-light leading-[0.8] tracking-[-0.05em] text-white/90">#{jam.number}</span>
        <span className="pb-1 font-display text-[2.4rem] italic leading-none text-lavender">{jam.theme}</span>
      </div>
      <p className="relative mt-4 max-w-md text-[14px] leading-relaxed text-white/70">{jam.brief}</p>
      <div className="relative mt-5 grid grid-cols-4 gap-1.5">
        {karyaList.slice(0, 4).map((k) => (
          <Link key={k.id} href={`/k/${k.id}`} className="aspect-square overflow-hidden rounded-md opacity-90 transition-opacity hover:opacity-100">
            <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full" grain={false} />
          </Link>
        ))}
      </div>
      <div className="relative mt-5 flex flex-wrap items-center gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-white/50">Sisa waktu</p>
          <Countdown hours={jam.endsInHours} className="text-2xl font-light" />
        </div>
        <div className="tabular text-[13px] text-white/60">{formatCount(jam.entries)} entri</div>
        <Button
          className="ml-auto"
          variant={joined ? "outline" : "primary"}
          onClick={() => run({ type: "ikut-jam", slug: jam.slug, label: `Jam #${jam.number}` })}
          icon={joined ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        >
          {joined ? "Kamu ikut" : "Ikut Jam"}
        </Button>
      </div>
    </Shell>
  );
}

// ── Pertanyaan (Minta Belajar) ──────────────────────────────────────
export function PertanyaanCard({ r }: { r: LearnRequest }) {
  const run = useAuthAction();
  const me = useSession((s) => s.meToo.includes(r.id));
  const count = r.meToo + (me ? 1 : 0);
  return (
    <Shell id={`lr-${r.id}`} className="p-6">
      <div className="flex items-center gap-2 text-[12.5px] text-muted">
        <Avatar handle={r.author} size={22} /> {findCreator(r.author)?.name} minta belajar · {r.when}
      </div>
      <p className="mt-4 font-display text-[1.75rem] leading-[1.15] tracking-[-0.015em]">
        <span className="text-accent">“</span>
        {r.title}
        <span className="text-accent">”</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Pill tone="muted">{r.level}</Pill>
        <Pill tone="muted">{r.format}</Pill>
        <Pill tone="muted">{CRAFT_LABEL[r.craft]}</Pill>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <AvatarStack handles={["dita", "bima", "laras", "arif.lensa", "galih", "sekar"]} size={26} />
        <span className="tabular text-[13px] text-muted">
          <motion.b key={count} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="inline-block text-ink">
            {count}
          </motion.b>{" "}
          orang juga mau
        </span>
        <Button
          size="sm"
          variant={me ? "secondary" : "outline"}
          className="ml-auto"
          onClick={() => run({ type: "aku-juga-mau", id: r.id, title: r.title }, () => useSession.getState().toggle("meToo", r.id))}
        >
          {me ? "✓ Aku juga mau" : "Aku juga mau"}
        </Button>
      </div>
    </Shell>
  );
}

// ── Lembar Peluang ──────────────────────────────────────────────────
export function PeluangCard({ p }: { p: Peluang }) {
  return (
    <Shell id={`pl-${p.id}`} tone="accent" className="p-6">
      <div className="flex items-center justify-between">
        <Pill>◆ Peluang · {p.type}</Pill>
        {p.blindReview && <span className="text-[12px] font-semibold text-muted">Review buta</span>}
      </div>
      <p className="mt-4 heading-2">{p.title}</p>
      <p className="text-[14px] text-muted">{p.org}</p>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-line py-3 text-[13px]">
        <div><dt className="text-muted">Fee</dt><dd className="tabular font-semibold">{p.fee}</dd></div>
        <div><dt className="text-muted">Tenggat</dt><dd className="tabular font-semibold">{p.deadline}</dd></div>
        <div><dt className="text-muted">Lokasi</dt><dd className="font-semibold">{p.location}</dd></div>
      </dl>
      <ol className="mt-4 flex items-center gap-1 text-[11.5px] font-semibold text-muted">
        {p.stages.map((s, i) => (
          <li key={s} className="flex items-center gap-1">
            {i > 0 && <span className="h-px w-3 bg-line-strong" />}
            <span className={cn("rounded-full px-2 py-1", i === 0 ? "bg-accent text-on-accent" : "bg-sunken")}>{s}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex items-center justify-between">
        <span className="tabular text-[13px] text-muted">{p.applicants} pelamar · nilai dari karya, bukan CV</span>
        <ButtonLink href={`/peluang/${p.id}`} size="sm" trailing={<ArrowRight className="h-4 w-4" />}>
          Lihat
        </ButtonLink>
      </div>
    </Shell>
  );
}

// ── Kalender (Sesi) ─────────────────────────────────────────────────
export function SesiCard({ s }: { s: Sesi }) {
  const run = useAuthAction();
  return (
    <Shell id={`sesi-${s.id}`} className="flex gap-5 p-5">
      <div className="flex w-[72px] shrink-0 flex-col items-center justify-center rounded-2xl bg-tint py-3 text-accent-soft-fg">
        <span className="tabular text-[2.2rem] font-light leading-none">{s.day}</span>
        <span className="eyebrow mt-1">{s.month}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="eyebrow text-faint">Sesi belajar · {s.price}</p>
        <p className="mt-1.5 font-semibold leading-snug">{s.title}</p>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
          <Avatar handle={s.mentor} size={18} /> {findCreator(s.mentor)?.name} · {s.time}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(s.taken / s.seats) * 100}%` }} />
          </div>
          <span className="tabular text-[12px] text-muted">{s.seats - s.taken} kursi lagi</span>
          <Button size="sm" variant="secondary" onClick={() => run({ type: "aku-juga-mau", id: s.id, title: s.title })}>
            Daftar
          </Button>
        </div>
      </div>
    </Shell>
  );
}

// ── Tumpukan (Rak) ──────────────────────────────────────────────────
export function RakCard({ id, title, curator, karya: list, followers }: { id: string; title: string; curator: string; karya: Karya[]; followers: number }) {
  return (
    <Shell id={`rak-${id}`} className="flex items-center gap-6 p-6">
      <div className="relative h-36 w-32 shrink-0">
        {list.slice(0, 4).map((k, i) => (
          <div
            key={k.id}
            className="absolute inset-0 overflow-hidden rounded-lg border-4 border-surface shadow-md transition-transform duration-500"
            style={{ transform: `rotate(${(i - 1.5) * 7}deg) translate(${(i - 1.5) * 6}px, ${Math.abs(i - 1.5) * 3}px)`, zIndex: i }}
          >
            <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={0.85} fit="cover" className="h-full w-full" grain={false} />
          </div>
        ))}
      </div>
      <div>
        <p className="eyebrow text-faint">Rak · dikurasi penikmat</p>
        <p className="mt-1.5 font-display text-2xl">{title}</p>
        <p className="mt-1 text-[13px] text-muted">
          oleh {findCreator(curator)?.name} · <span className="tabular">{followers}</span> pengikut
        </p>
        <p className="mt-3 text-[13px] text-muted">Penikmat juga kurator. Rak yang banyak diikuti jadi Signal Kurator.</p>
      </div>
    </Shell>
  );
}

// ── Persilangan (Titik Silang AI) ───────────────────────────────────
export function PersilanganCard({ a, b, alasan, score }: { a: Karya; b: Karya; alasan: string[]; score: number }) {
  const play = usePlayer((s) => s.play);
  const run = useAuthAction();
  const audio = [a, b].find((k) => k.format === "gelombang");
  const visual = [a, b].find((k) => k.format !== "gelombang") ?? a;
  const other = visual === a ? b : a;
  return (
    <Shell id={`x-${a.id}-${b.id}`} className="overflow-hidden">
      <div className="flex items-center gap-2 px-5 pb-3 pt-4">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-accent" aria-hidden>
          <g transform="rotate(-27 12 12)" fill="none" stroke="currentColor" strokeWidth="1.6">
            <ellipse cx="12.6" cy="8.6" rx="8" ry="3.9" />
            <ellipse cx="11.4" cy="15.4" rx="8" ry="3.9" />
          </g>
        </svg>
        <p className="eyebrow text-accent">Titik Silang</p>
        <span className="tabular ml-auto text-[12px] text-muted">kecocokan {Math.round(score * 100)}%</span>
      </div>
      <div className="relative grid h-64 grid-cols-2">
        <Link href={`/k/${visual.id}`} className="relative overflow-hidden [clip-path:polygon(0_0,100%_0,82%_100%,0_100%)]">
          <Artwork scene={visual.art.scene} seed={visual.art.seed} palette={visual.palette} ratio={0.8} fit="cover" className="h-full w-full" />
        </Link>
        <Link href={`/k/${other.id}`} className="relative -ml-[18%] overflow-hidden [clip-path:polygon(18%_0,100%_0,100%_100%,0_100%)]" style={{ width: "118%" }}>
          {other.format === "halaman" ? (
            <div className="paper-grain flex h-full flex-col justify-center bg-[#fdfcf8] py-6 pl-[26%] pr-6 font-display text-[#12131a]">
              <p className="text-xl leading-tight">{other.title}</p>
              <p className="mt-3 line-clamp-4 text-[13px] italic leading-relaxed opacity-75">{other.text?.body[0]}</p>
            </div>
          ) : (
            <Artwork scene={other.art.scene} seed={other.art.seed} palette={other.palette} ratio={0.8} fit="cover" className="h-full w-full" />
          )}
        </Link>
        <motion.svg
          viewBox="0 0 100 100"
          className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_4px_20px_rgba(107,53,255,0.6)]"
          aria-hidden
        >
          <g transform="rotate(-27 50 50)">
            <motion.ellipse cx="52" cy="38" rx="30" ry="13" fill="#fff" fillOpacity="0.85" initial={{ x: -30, y: -20, opacity: 0 }} whileInView={{ x: 0, y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.3, 0, 0, 1] }} />
            <motion.ellipse cx="48" cy="62" rx="30" ry="13" fill="#c9b8ff" initial={{ x: 30, y: 20, opacity: 0 }} whileInView={{ x: 0, y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.3, 0, 0, 1] }} />
          </g>
        </motion.svg>
      </div>
      <div className="p-5">
        <p className="text-[14.5px] leading-relaxed">
          <b>{findCreator(visual.owner)?.name}</b> ({findCreator(visual.owner)?.city}) dan <b>{findCreator(other.owner)?.name}</b> ({findCreator(other.owner)?.city}) belum saling kenal. Karya mereka bertemu di satu rasa.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {alasan.map((r) => (
            <span key={r} className="rounded-full bg-tint px-2.5 py-1 text-[12px] font-semibold text-accent-soft-fg">
              {r}
            </span>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {audio && (
            <Button size="sm" variant="secondary" icon={<Headphones className="h-4 w-4" />} onClick={() => play(audio)}>
              Dengarkan sambil melihat
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => run({ type: "lamar-crew", crew: "ep-senja", crewTitle: `kolaborasi ${findCreator(a.owner)?.name.split(" ")[0]} × ${findCreator(b.owner)?.name.split(" ")[0]}`, role: "Kolaborator" })}>
            Ajak kolaborasi
          </Button>
        </div>
        <p className="mt-3 text-[11.5px] text-faint">Dipasangkan oleh Spektrum Rasa · AI menemukan, manusia memutuskan.</p>
      </div>
    </Shell>
  );
}

// ── Catatan ─────────────────────────────────────────────────────────
export function CatatanCard({ id, author, body, ruang, when }: { id: string; author: string; body: string; ruang: string; when: string }) {
  return (
    <Shell id={`cat-${id}`} tone="bare" className="px-2 py-3">
      <div className="flex gap-3">
        <Avatar handle={author} size={34} />
        <div>
          <p className="text-[13px]">
            <b>{findCreator(author)?.name}</b> <span className="text-muted">· Host {ruang} · {when}</span>
          </p>
          <p className="mt-1.5 text-[16px] leading-relaxed">{body}</p>
          <button type="button" className="mt-2 text-[13px] font-semibold text-muted hover:text-ink">Balas</button>
        </div>
      </div>
    </Shell>
  );
}

// ── Lini Waktu (Jejak proses) ───────────────────────────────────────
export function JejakCard({ karya: k }: { karya: Karya }) {
  const [i, setI] = useState(k.jejak!.length - 1);
  const step = k.jejak![i];
  return (
    <Shell id={`jj-${k.id}`} className="border-dashed !border-line-strong p-5">
      <div className="flex items-center gap-2">
        <Pill tone="warning">WIP · Jejak</Pill>
        <span className="text-[13px] text-muted">
          {findCreator(k.owner)?.name} · {k.title}
        </span>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl bg-sunken">
        <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={k.art.ratio} stage={step.stage} className="block h-auto w-full" />
      </div>
      <input type="range" min={0} max={k.jejak!.length - 1} value={i} onChange={(e) => setI(+e.target.value)} aria-label="Geser tahap proses" className="mt-4 w-full accent-[var(--accent)]" />
      <div className="mt-1 flex justify-between text-[11.5px] font-semibold text-muted">
        {k.jejak!.map((s, j) => (
          <button key={s.label} type="button" onClick={() => setI(j)} className={cn(j === i && "text-accent")}>
            {s.label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[14px]">
        <b>{step.when}:</b> {step.note}
      </p>
    </Shell>
  );
}

// ── Penutup ─────────────────────────────────────────────────────────
export function PenutupCard() {
  return (
    <Shell id="penutup" tone="bare" className="relative overflow-hidden rounded-[var(--radius-xl)] border border-line bg-[linear-gradient(180deg,var(--surface),var(--surface-tint))] px-6 py-12 text-center">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true }} className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-on-accent">
        <Check className="h-6 w-6" />
      </motion.div>
      <p className="mt-5 font-display text-[1.9rem] leading-tight">Kamu sudah lihat semua yang baru.</p>
      <p className="mx-auto mt-2 max-w-sm text-[15px] text-muted">Feed Zavora punya akhir. Kalau masih ada waktu, ini cara menghabiskannya dengan baik:</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <ButtonLink href="/k/k-kucing-jendela#kritik" variant="primary" size="sm">Beri kritik ke pendatang baru</ButtonLink>
        <ButtonLink href="/jam/jam-47-hujan" variant="outline" size="sm">Cek Jam #47</ButtonLink>
        <ButtonLink href="/studio-hours" variant="outline" size="sm">Berkarya di Studio Hours</ButtonLink>
      </div>
    </Shell>
  );
}
