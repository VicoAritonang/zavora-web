"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { Countdown } from "@/components/feed/CommunityCards";
import { Card, Progress } from "@/components/ui/primitives";
import { jams, ruang } from "@/lib/data/community";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: "kenalan", label: "Kenalan di Ruang", href: "/ruang/ilustrasi-karakter" },
  { id: "karya", label: "Posting karya atau Jejak pertama", href: "/buat" },
  { id: "kritik", label: "Beri 1 kritik ke pendatang baru", href: "/k/k-kucing-jendela#kritik" },
  { id: "jam", label: "Ikut Jam #47", href: "/jam/jam-47-hujan" },
  { id: "profil", label: "Lengkapi profil", href: `/@${DEMO_HANDLE}` },
];

/** Checklist Langkah Pertama (plan/05 §4): gaya "Build the visitor page · 72%". */
export function FirstSteps() {
  const user = useSession((s) => s.user);
  const steps = useSession((s) => s.firstSteps);
  const joinedRooms = useSession((s) => s.joinedRooms);
  const jamsJoined = useSession((s) => s.jams);
  const done = (id: string) =>
    steps[id] || (id === "kenalan" && joinedRooms.length > 0) || (id === "jam" && jamsJoined.includes("jam-47-hujan"));
  const count = STEPS.filter((s) => done(s.id)).length;
  if (!user) return null;
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow text-muted">Zavora · Langkah pertama</p>
        <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent-soft-fg">● {count === STEPS.length ? "Selesai" : "Berjalan"}</span>
      </div>
      <p className="mt-3 text-[17px] font-medium tracking-[-0.01em]">Jadi warga Zavora</p>
      <div className="mt-3 flex items-center gap-3">
        <Progress value={count / STEPS.length} label="Progres langkah pertama" />
        <span className="tabular text-[13px] font-semibold">{Math.round((count / STEPS.length) * 100)}%</span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {STEPS.map((s) => {
          const d = done(s.id);
          return (
            <li key={s.id} className={cn("flex items-center gap-3 py-2.5 text-[13.5px]", d && "flash-row")}>
              <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", d ? "border-accent bg-accent text-on-accent" : "border-line-strong")}>
                <AnimatePresence>{d && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}><Check className="h-3 w-3" strokeWidth={3} /></motion.span>}</AnimatePresence>
              </span>
              <Link href={s.href} className={cn("flex-1", d ? "text-muted line-through decoration-line-strong" : "text-ink hover:text-accent")}>
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function JamRail() {
  const jam = jams[0];
  return (
    <Card className="world-tilt relative overflow-hidden p-5">
      <div aria-hidden className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[radial-gradient(circle,var(--orb-b),transparent_70%)]" />
      <p className="eyebrow relative text-muted">Jam #{jam.number} · &ldquo;{jam.theme}&rdquo;</p>
      <p className="relative mt-2 flex items-center gap-2 text-[13px] font-semibold text-success">
        <span className="h-1.5 w-1.5 rounded-full bg-success motion-safe:animate-[pulse-dot_2s_infinite]" /> Berlangsung
      </p>
      <Countdown hours={jam.endsInHours} className="relative mt-2 text-[1.75rem] font-light tracking-tight" />
      <p className="tabular relative mt-1 text-[12.5px] text-muted">{jam.entries} entri · {jam.crafts} craft</p>
      <Link href={`/jam/${jam.slug}`} className="relative mt-4 flex h-10 items-center justify-center rounded-full bg-accent text-sm font-semibold text-on-accent">
        Ikut Jam
      </Link>
    </Card>
  );
}

export function RuangRail() {
  const joined = useSession((s) => s.joinedRooms);
  const list = (joined.length ? ruang.filter((r) => joined.includes(r.slug)) : ruang.slice(0, 3)).slice(0, 4);
  return (
    <Card className="world-tilt p-5">
      <p className="eyebrow text-muted">{joined.length ? "Ruang-mu" : "Ruang yang sedang ramai"}</p>
      <ul className="mt-3 space-y-1">
        {list.map((r) => (
          <li key={r.slug}>
            <Link href={`/ruang/${r.slug}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-sunken">
              <span className="flex h-9 w-9 items-center justify-center rounded-full" style={{ background: `hsl(${r.hue} 70% 92%)`, color: `hsl(${r.hue} 55% 38%)` }}>
                ◯
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold">{r.name}</span>
                <span className="tabular text-[12px] text-muted">{r.threads.length + 3} thread baru · {r.activeThisWeek} aktif</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function RailFooter() {
  return (
    <p className="px-2 text-[12px] leading-relaxed text-faint">
      <Link href="/piagam-ai" className="hover:text-ink">Piagam AI</Link> · <Link href="/tentang" className="hover:text-ink">Tentang</Link> · Dibuat untuk kreator Indonesia. Feed ini punya akhir.
    </p>
  );
}
