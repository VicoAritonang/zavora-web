"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { DEMO_HANDLE } from "@/lib/data/creators";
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
  { id: "profil", label: "Lengkapi profil", href: `/@${DEMO_HANDLE}`, own: true },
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
        <Link href={"own" in next && user ? `/@${user.handle}` : next.href} className="group mt-3 flex items-center gap-2 text-[13px] text-muted hover:text-ink">
          <span className="text-faint">Berikutnya</span>
          <span className="truncate font-semibold text-ink">{next.label}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : (
        <p className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-success">
          <Check className="h-4 w-4" /> Semua langkah selesai
        </p>
      )}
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
