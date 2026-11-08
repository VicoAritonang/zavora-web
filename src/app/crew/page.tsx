import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { AvatarStack, Eyebrow, Pill } from "@/components/ui/primitives";
import { crews } from "@/lib/data/community";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { CrewDraftButton } from "@/features/crew/CrewDraftButton";

export const metadata: Metadata = { title: "Crew", description: "Tim proyek lintas disiplin dengan slot peran terbuka." };

export default function CrewIndex() {
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>Crew</Eyebrow>
            <h1 className="mt-3 heading-1">Dengan siapa kamu membuat sesuatu yang lebih besar?</h1>
            <p className="mt-2 max-w-2xl text-[15px] text-muted">Lamar dengan karya sebagai bukti. Slot bertanda Ramah Pemula terbuka untuk yang baru mulai.</p>
          </div>
          <CrewDraftButton />
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {crews.map((c) => {
            const open = c.roles.filter((r) => !r.filledBy);
            return (
              <Link key={c.slug} href={`/crew/${c.slug}`} className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between">
                  <Pill tone={c.status === "Merekrut" ? "tint" : c.status === "Rilis" ? "success" : "warning"}>{c.status}</Pill>
                  <span className="text-[12.5px] text-muted">{c.nature} · {c.deadline}</span>
                </div>
                <p className="mt-4 font-display text-[1.8rem] leading-tight">{c.title}</p>
                <p className="mt-2 text-[14px] text-muted">{c.goal}</p>
                <p className="mt-3 text-[12.5px] text-muted">{c.crafts.map((x) => CRAFT_LABEL[x]).join(" × ")}</p>
                <div className="mt-5 flex items-center justify-between">
                  <AvatarStack handles={c.roles.filter((r) => r.filledBy).map((r) => r.filledBy!)} />
                  <span className="text-[13px] font-semibold text-accent">{open.length ? `${open.length} slot terbuka: ${open.map((r) => r.title).join(", ")}` : "Tim lengkap"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
