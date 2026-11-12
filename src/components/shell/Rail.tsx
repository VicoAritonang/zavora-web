"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { Countdown } from "@/components/feed/CommunityCards";
import { KaryaArt } from "@/components/art/KaryaArt";
import { jams, ruang } from "@/lib/data/community";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";

/*
 * Rail ambien: tidak ada kartu, tidak ada bingkai. Isinya duduk langsung di
 * latar halaman, dipisah oleh ruang kosong dan satu benang cahaya tipis di
 * kiri (lihat AppShell), jadi kolom kanan terasa seperti bagian dari
 * halaman, bukan deretan widget.
 */

const STEPS = [
  { id: "kenalan", label: "Kenalan di Ruang", href: "/ruang/ilustrasi-karakter" },
  { id: "karya", label: "Posting karya atau Jejak pertama", href: "/buat" },
  { id: "kritik", label: "Beri 1 kritik ke pendatang baru", href: "/k/k-kucing-jendela#kritik" },
  { id: "jam", label: "Ikut Trend #47", href: "/jam/jam-47-hujan" },
  { id: "profil", label: "Lengkapi profil", href: `/@${DEMO_HANDLE}` },
];

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-[11px] font-semibold uppercase tracking-[0.14em] text-faint", className)}>{children}</p>;
}

/** Langkah pertama (plan/05 §4): satu garis progres dan satu langkah berikutnya, bukan checklist penuh. */
export function FirstSteps() {
  const user = useSession((s) => s.user);
  const steps = useSession((s) => s.firstSteps);
  const joinedRooms = useSession((s) => s.joinedRooms);
  const jamsJoined = useSession((s) => s.jams);
  const done = (id: string) =>
    steps[id] || (id === "kenalan" && joinedRooms.length > 0) || (id === "jam" && jamsJoined.includes("jam-47-hujan"));
  const count = STEPS.filter((s) => done(s.id)).length;
  const next = STEPS.find((s) => !done(s.id));
  const pct = Math.round((count / STEPS.length) * 100);
  if (!user) return null;
  return (
    <section aria-label="Langkah pertama">
      <div className="flex items-baseline justify-between">
        <Label>Jadi warga Zavora</Label>
        <span className="tabular font-display text-[1.6rem] font-light leading-none tracking-tight">
          {pct}
          <span className="text-[0.9rem] text-muted">%</span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Progres langkah pertama"
        className="mt-3 flex gap-1"
      >
        {STEPS.map((s) => (
          <span key={s.id} title={s.label} className={cn("h-1 flex-1 rounded-full transition-colors duration-500", done(s.id) ? "bg-accent" : "bg-line-strong/70")} />
        ))}
      </div>
      {next ? (
        <Link href={next.href} className="group mt-3 flex items-center gap-2 text-[13.5px] text-muted hover:text-ink">
          <span className="text-faint">Berikutnya</span>
          <span className="truncate font-semibold text-ink">{next.label}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : (
        <p className="mt-3 flex items-center gap-1.5 text-[13.5px] font-semibold text-success">
          <Check className="h-4 w-4" /> Semua langkah selesai
        </p>
      )}
    </section>
  );
}

/** Trends (dulu Jam): hitung mundur besar yang mengambang di latar, bukan kartu. */
export function JamRail() {
  const jam = jams[0];
  const entries = karya.filter((k) => k.jam === jam.slug).slice(0, 4);
  return (
    <section aria-label="Trends minggu ini" className="relative">
      <div aria-hidden className="pointer-events-none absolute -left-16 -top-12 h-48 w-48 rounded-full bg-[radial-gradient(circle,var(--orb-b),transparent_70%)] opacity-70 blur-2xl" />
      <div className="relative flex items-center justify-between">
        <Label>
          Trends · #{jam.number} &ldquo;{jam.theme}&rdquo;
        </Label>
        <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-success">
          <span className="h-1.5 w-1.5 rounded-full bg-success motion-safe:animate-[pulse-dot_2s_infinite]" /> Live
        </span>
      </div>
      <Countdown hours={jam.endsInHours} className="relative mt-2 block font-display text-[2.4rem] font-light leading-none tracking-[-0.03em]" />
      <div className="relative mt-4 flex items-center gap-3">
        <span className="flex -space-x-2.5">
          {entries.map((k, i) => (
            <Link key={k.id} href={`/k/${k.id}`} className="h-9 w-9 overflow-hidden rounded-lg ring-2 ring-bg transition-transform duration-300 hover:z-10 hover:-translate-y-1" style={{ rotate: `${(i - 1.5) * 4}deg` }}>
              <KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} />
            </Link>
          ))}
        </span>
        <span className="tabular text-[12.5px] text-muted">
          {jam.entries} entri · {jam.crafts} craft
        </span>
      </div>
      <Link href={`/jam/${jam.slug}`} className="group relative mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-accent">
        Ikut trend ini <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  );
}

export function RuangRail() {
  const joined = useSession((s) => s.joinedRooms);
  const list = (joined.length ? ruang.filter((r) => joined.includes(r.slug)) : ruang.slice(0, 3)).slice(0, 4);
  return (
    <section aria-label="Ruang">
      <Label>{joined.length ? "Ruang-mu" : "Ruang yang sedang ramai"}</Label>
      <ul className="mt-2">
        {list.map((r, i) => (
          <motion.li key={r.slug} initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }}>
            <Link href={`/ruang/${r.slug}`} className="group -mx-2 flex items-center gap-3 rounded-full px-2 py-1.5 transition-colors hover:bg-sunken/70">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full transition-transform group-hover:scale-125" style={{ background: `hsl(${r.hue} 65% 62%)`, boxShadow: `0 0 12px hsl(${r.hue} 80% 70% / 0.6)` }} />
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{r.name}</span>
              <span className="tabular shrink-0 text-[12px] text-faint">{r.threads.length + 3} baru</span>
            </Link>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

export function RailFooter() {
  return (
    <p className="text-[12px] leading-relaxed text-faint">
      <Link href="/piagam-ai" className="hover:text-ink">Piagam AI</Link> · <Link href="/tentang" className="hover:text-ink">Tentang</Link> · Dibuat untuk kreator Indonesia. Feed ini punya akhir.
    </p>
  );
}
