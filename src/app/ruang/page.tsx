import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { AvatarStack, Eyebrow } from "@/components/ui/primitives";
import { CountUp, Spotlight, Stagger, StaggerItem } from "@/components/ui/motion";
import { ruang } from "@/lib/data/community";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { JoinRuangButton } from "@/features/ruang/JoinRuangButton";
import { RuangFlag } from "@/features/ruang/RuangFlag";
import { TurTombol } from "@/components/tur/TurTombol";

export const metadata: Metadata = { title: "Ruang", description: "Komunitas kecil per craft, kota, dan minat. Setiap Ruang punya host." };

export default function RuangIndex() {
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px]">
        <div>
          <div>
            <div className="flex items-center justify-between gap-3">
              <Eyebrow>Ruang</Eyebrow>
              <TurTombol id="ruang-daftar" />
            </div>
            <h1 className="mt-3 heading-1">Ruang kecil, bukan satu obrolan raksasa.</h1>
            <p className="mt-2 max-w-2xl text-[15px] text-muted">Pilih Ruang berdasarkan craft atau kotamu. Tiap Ruang punya bendera, salam, dan wajahnya sendiri. Host akan menyapamu di thread Sambutan, dan karya pertamamu dijamin dibalas manusia dalam 24 jam.</p>
          </div>
        </div>
        <Stagger className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ruang.map((r, n) => (
            <StaggerItem key={r.slug} className="h-full">
            <Spotlight hue={r.hue} className="h-full rounded-lg bg-surface transition-transform duration-300 hover:-translate-y-0.5">
            <article data-tur={n === 0 ? "ruang-pertama" : undefined} className="flex h-full flex-col rounded-lg border border-line p-5 transition-shadow hover:shadow-md">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-14 shrink-0 items-center justify-center transition-transform duration-500 group-hover/spot:rotate-[-6deg] group-hover/spot:scale-110"><RuangFlag slug={r.slug} className="h-auto w-full drop-shadow-sm" /></span>
                <div className="min-w-0">
                  <Link href={`/ruang/${r.slug}`} className="block truncate text-[16px] font-semibold hover:text-accent">{r.name}</Link>
                  <p className="text-[12px] text-muted">{r.crafts.map((c) => CRAFT_LABEL[c]).join(" · ")}{r.city && ` · ${r.city}`}</p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-[14px] text-muted">{r.description}</p>
              <div className="mt-5 flex items-center justify-between">
                <span className="flex items-center gap-2 text-[12px] text-muted">
                  <AvatarStack handles={r.hosts} size={24} />
                  <span className="tabular"><CountUp value={r.members} /> · <span className="inline-flex items-center gap-1"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success [animation:pulse-dot_2.4s_ease-in-out_infinite]" />{r.activeThisWeek} aktif</span></span>
                </span>
                <span data-tur={n === 0 ? "gabung" : undefined}>
                  <JoinRuangButton slug={r.slug} name={r.name} />
                </span>
              </div>
            </article>
            </Spotlight>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </AppShell>
  );
}
