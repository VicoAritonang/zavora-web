import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { AvatarStack, Eyebrow } from "@/components/ui/primitives";
import { ruang } from "@/lib/data/community";
import { CRAFT_LABEL, formatCount } from "@/lib/core/labels";
import { JoinRuangButton } from "@/features/ruang/JoinRuangButton";

export const metadata: Metadata = { title: "Ruang", description: "Komunitas kecil per craft, kota, dan minat. Setiap Ruang punya host." };

export default function RuangIndex() {
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px]">
        <Eyebrow>Ruang</Eyebrow>
        <h1 className="mt-3 heading-1">Ruang kecil, bukan satu obrolan raksasa.</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-muted">Pilih Ruang berdasarkan craft atau kotamu. Host akan menyapamu di thread Sambutan, dan karya pertamamu dijamin dibalas manusia dalam 24 jam.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ruang.map((r) => (
            <article key={r.slug} className="flex flex-col rounded-[var(--radius-lg)] border border-line bg-surface p-5 transition-shadow hover:shadow-md">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-full text-lg" style={{ background: `hsl(${r.hue} 75% 92%)`, color: `hsl(${r.hue} 55% 40%)` }}>◯</span>
                <div className="min-w-0">
                  <Link href={`/ruang/${r.slug}`} className="block truncate text-[16px] font-semibold hover:text-accent">{r.name}</Link>
                  <p className="text-[12.5px] text-muted">{r.crafts.map((c) => CRAFT_LABEL[c]).join(" · ")}{r.city && ` · ${r.city}`}</p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-[14px] text-muted">{r.description}</p>
              <div className="mt-5 flex items-center justify-between">
                <span className="flex items-center gap-2 text-[12.5px] text-muted">
                  <AvatarStack handles={r.hosts} size={24} />
                  <span className="tabular">{formatCount(r.members)} · {r.activeThisWeek} aktif</span>
                </span>
                <JoinRuangButton slug={r.slug} name={r.name} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
