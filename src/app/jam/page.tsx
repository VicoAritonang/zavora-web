import type { Metadata } from "next";
import Link from "next/link";
import { Artwork } from "@/components/art/Artwork";
import { Countdown } from "@/components/feed/CommunityCards";
import { AppShell } from "@/components/shell/AppShell";
import { Eyebrow, Pill } from "@/components/ui/primitives";
import { CountUp, Spotlight, Stagger, StaggerItem } from "@/components/ui/motion";
import { jams } from "@/lib/data/community";
import { karya } from "@/lib/data/karya";

export const metadata: Metadata = { title: "Jam", description: "Tantangan bertema mingguan untuk semua craft." };

export default function JamIndex() {
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px]">
        <Eyebrow>Jam</Eyebrow>
        <h1 className="mt-3 heading-1">Apa yang bisa kamu buat minggu ini?</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-muted">Satu tema tiap minggu, rilis Senin, tutup Minggu. Ilustrator, musisi, penulis, developer, semua boleh ikut, sendiri atau bareng Crew.</p>
        <Stagger className="mt-8 space-y-4">
          {jams.map((j) => {
            const entries = karya.filter((k) => k.jam === j.slug || (j.slug === "jam-47-hujan" && k.tags.includes("hujan")));
            return (
              <StaggerItem key={j.slug}>
              <Spotlight className="rounded-[var(--radius-xl)] bg-surface">
              <Link href={`/jam/${j.slug}`} className="group grid gap-5 overflow-hidden rounded-[var(--radius-xl)] border border-line p-5 transition-shadow hover:shadow-md sm:grid-cols-[1fr_auto] sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone={j.status === "berlangsung" ? "success" : "warning"}>
                      {j.status === "berlangsung" && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success [animation:pulse-dot_2.4s_ease-in-out_infinite]" />}
                      {j.status === "berlangsung" ? "Berlangsung" : "Periode vote"}
                    </Pill>
                    <span className="text-[12.5px] text-muted">Jam {j.kind}</span>
                  </div>
                  <p className="mt-4 flex items-end gap-3">
                    <span className="font-display text-6xl font-light leading-[0.85] tracking-[-0.04em] transition-transform duration-500 ease-[var(--ease-emphasized)] group-hover:-translate-y-1">#{j.number}</span>
                    <span className="font-display text-3xl italic text-accent transition-transform delay-75 duration-500 ease-[var(--ease-emphasized)] group-hover:translate-x-1">{j.theme}</span>
                  </p>
                  <p className="mt-3 max-w-xl text-[14.5px] text-muted">{j.brief}</p>
                  <p className="tabular mt-4 text-[13px] text-muted">
                    <CountUp value={j.entries} /> entri · {j.crafts} craft {j.status === "berlangsung" && <>· sisa <Countdown hours={j.endsInHours} compact className="font-semibold text-ink" /></>}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-1.5 self-center sm:w-64">
                  {(entries.length ? entries : karya.slice(0, 3)).slice(0, 6).map((k, i) => (
                    <div key={k.id} className="aspect-square overflow-hidden rounded-lg transition-transform duration-500 ease-[var(--ease-emphasized)] group-hover:-translate-y-1 group-hover:rotate-[-2deg]" style={{ transitionDelay: `${i * 45}ms` }}>
                      <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full transition-transform duration-700 group-hover:scale-110" grain={false} />
                    </div>
                  ))}
                </div>
              </Link>
              </Spotlight>
              </StaggerItem>
            );
          })}
        </Stagger>
      </div>
    </AppShell>
  );
}
