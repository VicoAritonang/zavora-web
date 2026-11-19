"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check, Crown } from "lucide-react";
import { Avatar, CreatorLink, Pill } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { CountUp, Reveal, ScrollProgress, Stagger, StaggerItem } from "@/components/ui/motion";
import { findCrew } from "@/lib/data/community";
import { DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { CRAFT_LABEL } from "@/lib/core/labels";
import type { RoleSlot } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession, type Intent } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { CardTrack, KirimKartu, type Target } from "@/features/rekrut/KirimKartu";
import { MejaBundar, seatsOf } from "@/features/rekrut/MejaBundar";
import { MejaKetua } from "@/features/rekrut/MejaKetua";
import { cardKey, stageOf, useHydrateRekrut, useRekrut, useTicker } from "@/features/rekrut/store";

export function CrewView({ slug }: { slug: string }) {
  useHydrateRekrut();
  const crew = findCrew(slug)!;
  const owner = findCreator(crew.owner)!;
  const [target, setTarget] = useState<Target | null>(null);
  const followers = useSession((s) => s.following.includes(`crew:${slug}`));
  const user = useSession((s) => s.user);
  const captain = !!user && crew.owner === DEMO_HANDLE;
  const sent = useRekrut((s) => s.sent);
  const run = useAuthAction();
  const mine = useMemo(() => crew.roles.map((r) => sent[cardKey(slug, r.title)]).filter((c) => !!c), [crew.roles, sent, slug]);
  const now = useTicker(mine.length > 0);
  const hue = owner.hue;

  const open = (r: RoleSlot) => setTarget({ crew: slug, crewTitle: crew.title, role: r.title, captain: crew.owner, hue });
  const ask = (r: RoleSlot) => run({ type: "kirim-kartu", crew: slug, crewTitle: crew.title, role: r.title }, () => open(r));

  // kartu yang diminta saat masih tamu dibuka setelah masuk
  useEffect(() => {
    const on = (e: Event) => {
      const i = (e as CustomEvent<Intent>).detail;
      const r = i.type === "kirim-kartu" && i.crew === slug ? crew.roles.find((x) => x.title === i.role) : undefined;
      if (r) setTarget({ crew: slug, crewTitle: crew.title, role: r.title, captain: crew.owner, hue });
    };
    window.addEventListener("zavora:intent", on);
    return () => window.removeEventListener("zavora:intent", on);
  }, [crew, slug, hue]);

  // kursimu terisi begitu ketua menerima kartumu
  const accepted: Record<string, string> = {};
  const cards: Record<string, number> = {};
  for (const r of crew.roles) {
    const c = sent[cardKey(slug, r.title)];
    if (!c) continue;
    if (now && stageOf(c, now) === "diterima") accepted[r.id] = DEMO_HANDLE;
    else cards[r.id] = 1;
  }
  const seats = seatsOf(crew, accepted, cards, DEMO_HANDLE);

  return (
    <div className="mx-auto max-w-[1100px]">
      <ScrollProgress />
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={crew.status === "Merekrut" ? "tint" : crew.status === "Rilis" ? "success" : "warning"}>{crew.status}</Pill>
            <span className="text-[13px] text-muted">{crew.nature} · tenggat {crew.deadline}</span>
          </div>
          <h1 className="mt-4 font-display text-[clamp(2.4rem,5vw,3.6rem)] font-light leading-[1.02] tracking-[-0.03em]">{crew.title}</h1>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed">{crew.goal}</p>
          <p className="mt-4 flex items-center gap-2 text-[14px] text-muted"><Avatar handle={crew.owner} size={26} /> Ketua: <CreatorLink handle={crew.owner} /> · {owner.city}</p>
          <p className="mt-2 text-[14px] text-muted">{crew.crafts.map((c) => CRAFT_LABEL[c]).join(" × ")} · <CountUp value={crew.followers + (followers ? 1 : 0)} /> mengikuti perjalanan proyek</p>
          {captain && (
            <a href="#meja-ketua" className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#f2c46d]/50 bg-[#f2c46d]/10 px-4 py-2 text-[13.5px] font-semibold">
              <Crown className="h-4 w-4 text-warning" /> {crew.applicants?.length ?? 0} kartu menunggu di meja ketua ↓
            </a>
          )}
          {!captain && (
            <Button className="mt-5" variant={followers ? "secondary" : "outline"} onClick={() => run({ type: "ikuti", handle: `crew:${slug}`, to: crew.title }, () => useSession.getState().toggle("following", `crew:${slug}`))}>
              {followers ? "✓ Mengikuti log" : "Ikuti log proyek"}
            </Button>
          )}

          <section className="mt-10">
            <h2 className="heading-2">Log proyek</h2>
            <div className="relative mt-5">
              <span aria-hidden className="absolute bottom-0 left-0 top-0 w-px bg-line" />
              <motion.span
                aria-hidden
                className="absolute left-0 top-0 h-full w-px origin-top bg-accent"
                initial={{ scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 1.4, ease: [0.3, 0, 0, 1] }}
              />
              <Stagger as="ol" className="space-y-6 pl-6">
                {crew.log.map((l, i) => (
                  <StaggerItem as="li" key={l.text} className="relative">
                    <span className={cn("absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-accent", i === 0 ? "bg-accent [animation:pulse-dot_2.4s_ease-in-out_infinite]" : "bg-bg")} />
                    <p className="text-[12.5px] font-semibold text-muted">{l.when}</p>
                    <p className="mt-1 text-[15px]">{l.text}</p>
                  </StaggerItem>
                ))}
              </Stagger>
            </div>
          </section>
        </div>

        <aside className="space-y-3">
          {!captain && (
            <div className="rounded-[var(--radius-xl)] border border-line bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--accent)_14%,var(--surface)),var(--surface-sunken))] p-4">
              <p className="eyebrow text-muted">Meja bundar</p>
              <MejaBundar crew={crew} seats={seats} hue={hue} onSeat={crew.status === "Rilis" ? undefined : ask} className="mt-1" />
              <p className="text-center text-[12px] text-muted">{crew.status === "Rilis" ? "Semua kursi terisi. Proyek ini sudah rilis." : "Klik kursi kosong untuk mengirim kartu kreatormu."}</p>
            </div>
          )}
          {mine.map((c) => (
            <div key={c.role} className="rounded-[var(--radius-lg)] border border-accent/30 bg-tint/40 p-4">
              <p className="text-[12.5px] font-semibold text-accent-soft-fg">Kartumu untuk {c.role}</p>
              <CardTrack card={c} captain={crew.owner} className="mt-3" />
            </div>
          ))}
          <h2 className="pt-2 heading-3">Slot peran</h2>
          <Stagger className="space-y-3">
            {crew.roles.map((r) => {
              const applied = !!sent[cardKey(slug, r.title)];
              const seated = accepted[r.id];
              const who = r.filledBy ?? seated;
              return (
                <StaggerItem key={r.id} className={cn("rounded-[var(--radius-lg)] border p-4 transition-[transform,box-shadow] duration-300", who ? "border-line bg-surface" : "border-dashed border-accent/50 bg-tint/30 hover:-translate-y-0.5 hover:shadow-md")}>
                  <div className="flex items-start gap-3" data-slot={r.title}>
                    {who ? <Avatar handle={who} size={36} /> : <span className="flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-accent text-accent">+</span>}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{r.title}</p>
                      {r.filledBy ? (
                        <p className="text-[13px] text-muted">diisi <CreatorLink handle={r.filledBy} /></p>
                      ) : seated ? (
                        <p className="text-[13px] font-semibold text-success">Kamu duduk di kursi ini</p>
                      ) : (
                        <>
                          <p className="text-[13px] text-muted">{r.skills.join(" · ")} · {r.commitment}</p>
                          {r.beginnerFriendly && <span className="mt-1.5 inline-block rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success">Ramah pemula</span>}
                        </>
                      )}
                    </div>
                    {!who && !captain && (
                      <Button size="sm" variant={applied ? "secondary" : "primary"} disabled={applied} onClick={() => ask(r)}>
                        {applied ? <><Check className="h-4 w-4" /> Terkirim</> : "Kirim kartu"}
                      </Button>
                    )}
                  </div>
                </StaggerItem>
              );
            })}
          </Stagger>
          <Reveal className="pt-1 text-[12px] text-faint">Kirim kartu kreator: karya sebagai bukti, alamat di baliknya. Bukan CV.</Reveal>
        </aside>
      </div>
      {captain && (
        <section id="meja-ketua" className="mt-12 scroll-mt-20" aria-label="Meja ketua">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[#f2c46d]/40 bg-[#f2c46d]/10 px-4 py-3">
            <p className="flex items-center gap-2 text-[14px] font-semibold"><Crown className="h-4 w-4 text-warning" /> Kamu ketua Crew ini. {crew.applicants?.length ?? 0} kartu kreator sampai di mejamu.</p>
            <Link href="/crew/markas" className="text-[13px] font-semibold text-accent">Buka Markas →</Link>
          </div>
          <MejaKetua crew={crew} applicants={crew.applicants ?? []} hue={hue} />
        </section>
      )}
      <KirimKartu target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
