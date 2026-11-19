"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { ButtonLink, Button } from "@/components/ui/Button";
import { EmptyState, Eyebrow, Pill } from "@/components/ui/primitives";
import { crews } from "@/lib/data/community";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { ARRIVAL_MS, incomingFor } from "./applicants";
import { MejaKetua } from "./MejaKetua";
import { useHydrateRekrut, useRekrut, useTicker } from "./store";

/** Markas Ketua: semua Crew yang kamu pimpin, dengan meja kartu masing-masing. */
export function Markas() {
  useHydrateRekrut();
  const user = useSession((s) => s.user);
  const openGate = useUI((s) => s.openGate);
  const mine = useRekrut((s) => s.mine);
  const list = useMemo(() => [...mine, ...crews.filter((c) => c.owner === DEMO_HANDLE).map((c) => ({ ...c, createdAt: 0 }))], [mine]);
  const [pick, setPick] = useState<string | null>(null);
  const crew = list.find((c) => c.slug === pick) ?? list[0];
  const generated = useMemo(() => (crew && !crew.applicants ? incomingFor(crew) : []), [crew]);
  // kartu untuk Crew baru berdatangan satu per satu
  const waiting = !!crew && !crew.applicants && generated.length > 0;
  const now = useTicker(waiting, 1000);
  const applicants = crew?.applicants ?? (now ? generated.filter((_, i) => now >= crew.createdAt + 1500 + i * ARRIVAL_MS) : []);

  if (!user)
    return (
      <div className="mx-auto max-w-[760px]">
        <Eyebrow>Markas Ketua</Eyebrow>
        <h1 className="mt-3 heading-1">Meja tempat kartu kreator berdatangan.</h1>
        <div className="mt-8">
          <EmptyState title="Masuk untuk membuka Markas" body="Di sini kamu memilih siapa yang duduk di kursi Crew-mu." action={<Button onClick={() => openGate({ type: "buka-crew", title: "Markas" })}>Masuk</Button>} />
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Markas Ketua</Eyebrow>
          <h1 className="mt-3 heading-1">Siapa yang duduk di kursi berikutnya?</h1>
          <p className="mt-2 max-w-2xl text-[15px] text-muted">Kartu kreator yang ingin bergabung tergeletak di mejamu. Balik kartunya untuk melihat alamat, lalu terima ke kursi atau simpan untuk nanti.</p>
        </div>
        <ButtonLink href="/crew/buka" variant="secondary" icon={<Plus className="h-4 w-4" />}>Kumpulkan Crew baru</ButtonLink>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Crew-mu">
        {list.map((c) => (
          <button key={c.slug} type="button" role="tab" aria-selected={c.slug === crew?.slug} onClick={() => setPick(c.slug)} className={cn("shrink-0 rounded-full border px-4 py-2 text-[13.5px] font-semibold transition-colors", c.slug === crew?.slug ? "border-accent bg-tint text-accent-soft-fg" : "border-line bg-surface hover:border-line-strong")}>
            ⚑ {c.title}
          </button>
        ))}
      </div>

      {crew && (
        <section className="mt-6" aria-label={`Meja ${crew.title}`}>
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Pill>{crew.status}</Pill>
            <span className="text-[13px] text-muted">{crew.nature} · tenggat {crew.deadline} · {crew.crafts.map((c) => CRAFT_LABEL[c]).join(" × ")}</span>
            {crew.createdAt === 0 && <Link href={`/crew/${crew.slug}`} className="text-[13px] font-semibold text-accent">Halaman publik →</Link>}
          </div>
          <p className="mb-5 max-w-2xl text-[15px]">{crew.goal}</p>
          <MejaKetua key={crew.slug} crew={crew} applicants={applicants} />
          {waiting && applicants.length < generated.length && <p className="mt-4 text-center text-[12.5px] text-muted">Kartu berikutnya sedang dalam perjalanan… ({applicants.length}/{generated.length})</p>}
        </section>
      )}
    </div>
  );
}
