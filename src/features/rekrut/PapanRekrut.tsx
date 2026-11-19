"use client";

import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, Crown, Plus } from "lucide-react";
import { PeluangCard } from "@/components/feed/CommunityCards";
import { FeedProvider } from "@/components/feed/FeedContext";
import { ButtonLink } from "@/components/ui/Button";
import { AvatarStack, Eyebrow, Pill } from "@/components/ui/primitives";
import { Spotlight, Stagger, StaggerItem } from "@/components/ui/motion";
import { crews, peluang } from "@/lib/data/community";
import { creators, DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { CRAFT_LABEL } from "@/lib/core/labels";
import type { Crew } from "@/lib/core/types";
import { MejaBundar, seatsOf } from "./MejaBundar";

/** Meja contoh di hero: kartu berdatangan, sesekali kursi terisi, lalu mulai lagi. */
function LiveTable() {
  const reduced = useReducedMotion();
  const crew = crews.find((c) => c.slug === "kos-angker-studio")!;
  const open = crew.roles.filter((r) => !r.filledBy);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => !document.hidden && setTick((n) => (n + 1) % 9), 1600);
    return () => window.clearInterval(t);
  }, [reduced]);
  const cards: Record<string, number> = {};
  const accepted: Record<string, string> = {};
  const guests = creators.filter((c) => c.crafts.includes("tulisan") || c.crafts.includes("musik"));
  open.forEach((r, i) => {
    const n = Math.max(0, Math.min(3, tick - i * 2));
    if (tick >= 6 + i) accepted[r.id] = guests[(i * 3) % guests.length].handle;
    else cards[r.id] = n;
  });
  const fresh = Object.values(accepted).at(-1);
  return (
    <div className="relative">
      <MejaBundar crew={crew} seats={seatsOf(crew, accepted, cards, fresh)} hue={findCreator(crew.owner)?.hue} />
      <p className="text-center text-[12px] text-muted">
        Meja <b className="text-ink">{crew.title}</b>: {Object.keys(accepted).length ? `${findCreator(fresh!)?.name.split(" ")[0]} baru saja duduk` : "kartu kreator berdatangan"}
      </p>
    </div>
  );
}

function KursiCard({ crew }: { crew: Crew }) {
  const open = crew.roles.filter((r) => !r.filledBy);
  return (
    <Spotlight hue={findCreator(crew.owner)?.hue} className="h-full rounded-[var(--radius-lg)] bg-surface transition-transform duration-300 hover:-translate-y-0.5">
      <Link href={`/crew/${crew.slug}`} className="grid h-full grid-cols-[140px_1fr] items-center gap-4 rounded-[var(--radius-lg)] border border-line p-4 transition-shadow hover:shadow-md sm:grid-cols-[170px_1fr]">
        <MejaBundar crew={crew} seats={seatsOf(crew)} compact hue={findCreator(crew.owner)?.hue} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Pill>{crew.nature}</Pill>
            <span className="truncate text-[12px] text-muted">oleh {findCreator(crew.owner)?.name}</span>
          </div>
          <p className="mt-2 font-display text-[1.45rem] leading-tight">{crew.title}</p>
          <p className="mt-1 line-clamp-2 text-[13px] text-muted">{crew.goal}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {open.map((r) => (
              <span key={r.id} className="rounded-full border border-dashed border-accent/60 px-2 py-0.5 text-[11.5px] font-semibold text-accent">+ {r.title}</span>
            ))}
          </div>
        </div>
      </Link>
    </Spotlight>
  );
}

/** Papan Rekrut: Peluang dibingkai sebagai tim yang sedang dikumpulkan. */
export function PapanRekrut() {
  const recruiting = crews.filter((c) => c.owner !== DEMO_HANDLE && c.roles.some((r) => !r.filledBy));
  return (
    <div className="mx-auto max-w-[1100px]">
      <section className="grid items-center gap-8 lg:grid-cols-[1fr_440px]">
        <div>
          <Eyebrow>Peluang</Eyebrow>
          <h1 className="mt-3 heading-1">Kumpulkan crew, atau isi kursi yang kosong.</h1>
          <p className="mt-3 max-w-xl text-[15px] text-muted">
            Di sini karyamu jadi penghidupan lewat tim. Ketua membuka kursi, kreator mengirim <b className="text-ink">kartu kreator</b>: karya sebagai bukti, alamat di baliknya. Ketua membalik kartunya, lalu menerimanya ke meja.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <ButtonLink href="/crew/buka" icon={<Plus className="h-4 w-4" />}>Kumpulkan Crew</ButtonLink>
            <ButtonLink href="/crew/markas" variant="outline" icon={<Crown className="h-4 w-4" />}>Markas Ketua</ButtonLink>
          </div>
          <ol className="mt-8 grid max-w-xl gap-3 sm:grid-cols-3">
            {[
              ["⚑", "Kibarkan panji", "Tulis proyek, buka kursi."],
              ["✉", "Kirim kartu", "Karya + alamat, disegel."],
              ["🤝", "Duduk di meja", "Ketua menerima, tim lengkap."],
            ].map(([g, t, b]) => (
              <li key={t} className="rounded-2xl bg-sunken p-3.5">
                <span aria-hidden className="text-[18px]">{g}</span>
                <p className="mt-1 text-[13.5px] font-semibold">{t}</p>
                <p className="text-[12.5px] text-muted">{b}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-line bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--accent)_16%,var(--surface)),var(--surface-sunken))] p-5">
          <LiveTable />
        </div>
      </section>

      <section className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow text-muted">Kursi kosong minggu ini</p>
            <h2 className="mt-2 heading-2">Crew yang sedang mengumpulkan tim</h2>
          </div>
          <Link href="/crew" className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-accent">Semua Crew <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        <Stagger className="mt-5 grid gap-4 md:grid-cols-2">
          {recruiting.map((c) => (
            <StaggerItem key={c.slug} className="h-full">
              <KursiCard crew={c} />
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <section className="mt-14">
        <p className="eyebrow text-muted">Tim berbayar</p>
        <h2 className="mt-2 heading-2">Studio & brand mencari anggota tim</h2>
        <p className="mt-2 max-w-2xl text-[14px] text-muted">Alurnya sama: kirim kartu, lalu <b className="text-ink">Challenge → Trial → Kerja Bareng</b>. Review buta tersedia: nama, foto, dan kampus disembunyikan sampai shortlist.</p>
        <FeedProvider>
          <Stagger className="mt-5 grid gap-4 md:grid-cols-2">
            {peluang.map((p) => (
              <StaggerItem key={p.id}>
                <PeluangCard p={p} />
              </StaggerItem>
            ))}
          </Stagger>
        </FeedProvider>
        <div className="mt-8 flex items-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line-strong p-4">
          <AvatarStack handles={recruiting.flatMap((c) => c.roles.filter((r) => r.filledBy).map((r) => r.filledBy!)).slice(0, 5)} />
          <p className="flex-1 text-[13.5px] text-muted">{recruiting.length} Crew dan {peluang.length} tim berbayar membuka kursi. {crews.flatMap((c) => c.crafts).filter((v, i, a) => a.indexOf(v) === i).slice(0, 4).map((c) => CRAFT_LABEL[c]).join(", ")}, dan lainnya.</p>
        </div>
      </section>
    </div>
  );
}
