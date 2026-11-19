"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar } from "@/components/ui/primitives";
import { creators, DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { formatCount } from "@/lib/core/labels";
import type { Ruang } from "@/lib/core/types";
import { usePlayer } from "@/lib/stores/player";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { Bendera } from "./Bendera";
import type { Block, Identitas } from "./identitas";

/** Bingkai sampul menurut gaya pilihan host. Isi header tetap sama. */
export function Sampul({ id, children, flag }: { id: Identitas; children: ReactNode; flag: ReactNode }) {
  if (id.sampul === "neon")
    return (
      <div className="relative overflow-hidden rounded-[var(--radius-xl)] bg-[#0b0817] p-6 text-white sm:p-8 [--text:#fbfaf7] [--text-muted:#b9b4cc] [--surface:#160f2a] [--border:#2f2750]">
        <div aria-hidden className="absolute inset-0 opacity-70" style={{ background: `radial-gradient(60% 80% at 85% 10%, hsl(${id.hue} 90% 55% / 0.45), transparent 70%), radial-gradient(40% 60% at 0% 100%, hsl(${(id.hue + 60) % 360} 90% 55% / 0.3), transparent 70%)` }} />
        <div aria-hidden className="absolute inset-0 opacity-25 [background-image:linear-gradient(transparent_0_3px,rgb(255_255_255/0.06)_3px_4px)] [background-size:100%_4px]" />
        <div className="relative flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-1 [&_.ruang-judul]:[text-shadow:0_0_18px_hsl(var(--ruang-h)_95%_65%),0_0_42px_hsl(var(--ruang-h)_95%_60%)]">{children}</div>
          <div className="w-32 shrink-0 sm:w-40">{flag}</div>
        </div>
      </div>
    );
  if (id.sampul === "papan")
    return (
      <div className="relative overflow-hidden rounded-[var(--radius-xl)] bg-[#c99a62] p-4 sm:p-6" style={{ backgroundImage: "radial-gradient(#a87b45 1.2px, transparent 1.6px)", backgroundSize: "14px 14px" }}>
        <div className="relative flex flex-wrap items-start gap-4">
          <div className="relative min-w-0 flex-1 rotate-[-0.6deg] rounded-md bg-surface p-5 shadow-[0_10px_24px_-10px_rgb(0_0_0/0.4)] sm:p-7">
            <span aria-hidden className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_35%,#ff8a8a,#c0392b)] shadow" />
            {children}
          </div>
          <div className="w-28 shrink-0 rotate-[4deg] rounded-md bg-surface/90 p-2 shadow-md sm:w-36">{flag}</div>
        </div>
      </div>
    );
  if (id.sampul === "zine")
    return (
      <div className="relative overflow-hidden rounded-[var(--radius-xl)] border border-line bg-[#f6f0e4] p-6 text-[#1b1714] sm:p-8 [--text:#1b1714] [--text-muted:#5e554b] [--surface:#fffaf0]" style={{ backgroundImage: `radial-gradient(hsl(${id.hue} 50% 40% / 0.18) 1px, transparent 1.4px)`, backgroundSize: "7px 7px" }}>
        <span aria-hidden className="absolute -left-8 bottom-4 rotate-[-6deg] bg-[hsl(var(--ruang-h)_70%_55%)] px-10 py-1 text-[11px] font-black uppercase tracking-[0.3em] text-white">edisi warga</span>
        <div className="relative flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-1 [&_.ruang-judul]:inline [&_.ruang-judul]:bg-[#1b1714] [&_.ruang-judul]:px-2 [&_.ruang-judul]:text-[#f6f0e4] [&_.ruang-judul]:[box-decoration-break:clone]">{children}</div>
          <div className="w-28 shrink-0 -rotate-6 bg-white p-2 shadow-lg sm:w-36">{flag}</div>
        </div>
      </div>
    );
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-xl)] border border-line bg-surface p-6 sm:p-8">
      <div aria-hidden className="absolute -right-20 -top-24 h-72 w-72 rounded-full blur-3xl [animation:orb-drift_24s_ease-in-out_infinite]" style={{ background: `radial-gradient(circle, hsl(${id.hue} 85% 75% / 0.55), transparent 70%)` }} />
      <div aria-hidden className="absolute right-10 top-0 h-full w-48 opacity-60" style={{ background: `conic-gradient(from 180deg at 50% 0%, transparent 160deg, hsl(${id.hue} 90% 85% / 0.5) 180deg, transparent 200deg)` }} />
      <div className="relative flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-1">{children}</div>
        <div className="w-32 shrink-0 sm:w-40">{flag}</div>
      </div>
    </div>
  );
}

function Manifesto({ r, id }: { r: Ruang; id: Identitas }) {
  return (
    <section aria-label="Manifesto" className="relative overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface p-5 sm:p-6">
      <span aria-hidden className="absolute -right-2 -top-6 text-[110px] leading-none opacity-10">{id.emoji}</span>
      <p className="eyebrow text-accent">Manifesto {r.name}</p>
      <p className="ruang-judul mt-2 text-[clamp(1.35rem,3vw,1.9rem)] leading-snug">&ldquo;{id.motto}&rdquo;</p>
      <p className="mt-3 text-[14px] text-muted">
        Di sini kita saling menyebut <b className="text-ink">{id.anggota}</b>. Yang menjaga pintu disebut <b className="text-ink">{id.host}</b>. Salam kami: <b className="text-accent">{id.salam}</b>
      </p>
    </section>
  );
}

function Lagu({ id }: { id: Identitas }) {
  const k = id.lagu ? getKarya(id.lagu) : undefined;
  const current = usePlayer((s) => s.current?.id);
  const playing = usePlayer((s) => s.playing);
  const toggle = usePlayer((s) => s.toggle);
  if (!k) return null;
  const on = current === k.id && playing;
  return (
    <section aria-label="Lagu tema" className="flex items-center gap-4 rounded-[var(--radius-lg)] border border-line bg-surface p-4">
      <div className={cn("relative h-16 w-16 shrink-0 overflow-hidden rounded-full ring-4 ring-tint", on && "[animation:vinyl-spin_6s_linear_infinite]")}>
        <KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} sizes="64px" />
        <span aria-hidden className="absolute inset-[38%] rounded-full bg-surface" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="eyebrow text-accent">Lagu tema Ruang</p>
        <p className="truncate text-[16px] font-semibold">{k.title}</p>
        <p className="truncate text-[13px] text-muted">oleh {findCreator(k.owner)?.name} · diputar saat warga berkumpul</p>
      </div>
      <button type="button" onClick={() => toggle(k)} aria-label={on ? `Jeda ${k.title}` : `Putar ${k.title}`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-md transition-transform hover:scale-105">
        {on ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
      </button>
    </section>
  );
}

function Sorotan({ id }: { id: Identitas }) {
  const k = id.sorotan ? getKarya(id.sorotan) : undefined;
  if (!k) return null;
  return (
    <section aria-label="Karya sorotan" className="grid items-center gap-5 rounded-[var(--radius-lg)] border border-line bg-surface p-4 sm:grid-cols-[220px_1fr]">
      <KaryaTile karya={k} />
      <div>
        <p className="eyebrow text-accent">{id.emoji} Sorotan pilihan {id.host}</p>
        <p className="ruang-judul mt-2 text-[1.6rem] leading-tight">{k.title}</p>
        <p className="mt-2 line-clamp-3 text-[14px] text-muted">{k.description}</p>
        <Link href={`/k/${k.id}`} className="mt-3 inline-block text-[13.5px] font-semibold text-accent">Lihat karya →</Link>
      </div>
    </section>
  );
}

function Warga({ r, id }: { r: Ruang; id: Identitas }) {
  const joined = useSession((s) => s.joinedRooms.includes(r.slug) && !!s.user);
  const people = useMemo(() => {
    const list = creators.filter((c) => c.handle !== DEMO_HANDLE && !r.hosts.includes(c.handle) && c.crafts.some((x) => r.crafts.includes(x))).slice(0, 10);
    return [...r.hosts.map((h) => ({ handle: h, host: true })), ...list.map((c) => ({ handle: c.handle, host: false }))];
  }, [r]);
  return (
    <section aria-label="Dinding warga" className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
      <div className="flex items-baseline justify-between">
        <p className="heading-3">Dinding warga</p>
        <p className="tabular text-[13px] text-muted">{formatCount(r.members + (joined ? 1 : 0))} {id.anggota}</p>
      </div>
      <ul className="mt-4 flex flex-wrap gap-3">
        <AnimatePresence>
          {joined && (
            <motion.li key="kamu" initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex flex-col items-center gap-1">
              <span className="relative">
                <Avatar handle={DEMO_HANDLE} size={44} className="ring-2 ring-accent" />
                <span className="absolute -right-1 -top-1 text-[14px]">{id.emoji}</span>
              </span>
              <span className="text-[11px] font-semibold text-accent">Kamu</span>
            </motion.li>
          )}
        </AnimatePresence>
        {people.map((p) => (
          <li key={p.handle}>
            <Link href={`/@${p.handle}`} className="flex flex-col items-center gap-1" title={`${findCreator(p.handle)?.name} · ${p.host ? id.host : id.anggota}`}>
              <Avatar handle={p.handle} size={44} className={cn(p.host && "ring-2 ring-[#f2c46d]")} />
              <span className={cn("max-w-[64px] truncate text-[11px]", p.host ? "font-semibold text-warning" : "text-muted")}>{p.host ? id.host : findCreator(p.handle)?.name.split(" ")[0]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Blok identitas dalam urutan pilihan host. */
export function Blok({ r, id }: { r: Ruang; id: Identitas }) {
  const render: Record<Block, ReactNode> = { manifesto: <Manifesto r={r} id={id} />, lagu: <Lagu id={id} />, sorotan: <Sorotan id={id} />, warga: <Warga r={r} id={id} /> };
  if (!id.blok.length) return null;
  return (
    <div className="mt-5 space-y-4">
      {id.blok.map((b) => (
        <motion.div key={b} layout transition={{ type: "spring", stiffness: 300, damping: 32 }}>
          {render[b]}
        </motion.div>
      ))}
    </div>
  );
}

/** Perayaan bergabung: bendera dikibarkan dan salam khas Ruang menyambut. */
export function Sambutan({ show, id, name, n }: { show: boolean; id: Identitas; name: string; n: number }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="pointer-events-none fixed inset-0 z-[85] flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-live="polite">
          <div className="absolute inset-0 bg-[var(--scrim)]" />
          {Array.from({ length: 14 }, (_, i) => (
            <motion.span key={i} aria-hidden className="absolute text-[22px]" style={{ left: `${8 + ((i * 47) % 84)}%`, top: "60%" }} initial={{ y: 0, opacity: 0 }} animate={{ y: -260 - (i % 4) * 60, opacity: [0, 1, 0], rotate: (i % 2 ? 1 : -1) * 40 }} transition={{ duration: 1.8, delay: i * 0.05, ease: "easeOut" }}>
              {id.emoji}
            </motion.span>
          ))}
          <motion.div className="relative w-[min(360px,90vw)] rounded-[var(--radius-xl)] bg-surface p-6 text-center shadow-lg" initial={{ y: 30, scale: 0.94 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }}>
            <div className="relative mx-auto h-36 w-40">
              <motion.div className="absolute inset-x-0" initial={{ top: "60%" }} animate={{ top: "0%" }} transition={{ duration: 1.1, ease: [0.3, 0, 0, 1] }}>
                <Bendera spec={id.bendera} pole className="mx-auto h-32 w-auto" />
              </motion.div>
            </div>
            <p className="ruang-judul mt-3 text-[1.6rem] leading-tight text-accent">{id.salam}</p>
            <p className="mt-2 text-[14px] text-muted">Kamu {id.anggota} ke-{formatCount(n)} di {name}.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
