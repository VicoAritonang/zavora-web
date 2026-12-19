import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { AvatarStack, Eyebrow, Pill } from "@/components/ui/primitives";
import { Spotlight, Stagger, StaggerItem } from "@/components/ui/motion";
import { crews } from "@/lib/data/community";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { CrewDraftButton } from "@/features/crew/CrewDraftButton";
import { ButtonLink } from "@/components/ui/Button";
import { TurTombol } from "@/components/tur/TurTombol";

export const metadata: Metadata = { title: "Crew", description: "Tim proyek lintas disiplin dengan slot peran terbuka." };

export default function CrewIndex() {
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <Eyebrow>Crew</Eyebrow>
              <TurTombol id="crew" />
            </div>
            <h1 className="mt-3 heading-1">Dengan siapa kamu membuat sesuatu yang lebih besar?</h1>
            <p className="mt-2 max-w-2xl text-[15px] text-muted">Kirim kartu kreator ke meja ketua: karya sebagai bukti, alamat di baliknya. Kursi bertanda Ramah Pemula terbuka untuk yang baru mulai.</p>
          </div>
          <div data-tur="crew-aksi" className="flex flex-wrap gap-2">
            <ButtonLink href="/crew/buka">⚑ Kumpulkan Crew</ButtonLink>
            <ButtonLink href="/crew/markas" variant="outline">Markas Ketua</ButtonLink>
            <CrewDraftButton />
          </div>
        </div>
        <Stagger className="mt-8 grid gap-4 md:grid-cols-2">
          {crews.map((c, n) => {
            const open = c.roles.filter((r) => !r.filledBy);
            return (
              <StaggerItem key={c.slug} className="h-full">
              <Spotlight className="h-full rounded-lg bg-surface transition-transform duration-300 hover:-translate-y-0.5">
              <Link href={`/crew/${c.slug}`} data-tur={n === 0 ? "crew-pertama" : undefined} className="block h-full rounded-lg border border-line p-5 transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between">
                  <Pill tone={c.status === "Merekrut" ? "tint" : c.status === "Rilis" ? "success" : "warning"}>{c.status}</Pill>
                  <span className="text-[12px] text-muted">{c.nature} · {c.deadline}</span>
                </div>
                <p className="mt-4 font-display text-[1.8rem] leading-tight">{c.title}</p>
                <p className="mt-2 text-[14px] text-muted">{c.goal}</p>
                <p className="mt-3 text-[12px] text-muted">{c.crafts.map((x) => CRAFT_LABEL[x]).join(" × ")}</p>
                <div className="mt-4 flex gap-1" aria-label={`${c.roles.length - open.length} dari ${c.roles.length} slot terisi`}>
                  {c.roles.map((r, i) => (
                    <span
                      key={r.id}
                      className={r.filledBy ? "h-1.5 flex-1 rounded-full bg-accent" : "h-1.5 flex-1 rounded-full border border-dashed border-accent/60 transition-colors duration-500 group-hover/spot:bg-accent/20"}
                      style={{ transitionDelay: `${i * 60}ms` }}
                    />
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-between">
                  <AvatarStack handles={c.roles.filter((r) => r.filledBy).map((r) => r.filledBy!)} />
                  <span className="text-[13px] font-semibold text-accent">{open.length ? `${open.length} slot terbuka: ${open.map((r) => r.title).join(", ")}` : "Tim lengkap"}</span>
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
