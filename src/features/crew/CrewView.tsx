"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Check } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { OrbitCard } from "@/components/feed/CommunityCards";
import { FeedProvider } from "@/components/feed/FeedContext";
import { Avatar, CreatorLink, Pill } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { CountUp, Reveal, ScrollProgress, Stagger, StaggerItem } from "@/components/ui/motion";
import { findCrew } from "@/lib/data/community";
import { findCreator } from "@/lib/data/creators";
import { karyaBy } from "@/lib/data/karya";
import { CRAFT_LABEL } from "@/lib/core/labels";
import type { RoleSlot } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

export function CrewView({ slug }: { slug: string }) {
  const crew = findCrew(slug)!;
  const owner = findCreator(crew.owner)!;
  const [applying, setApplying] = useState<RoleSlot | null>(null);
  const apps = useSession((s) => s.applications);
  const followers = useSession((s) => s.following.includes(`crew:${slug}`));
  const run = useAuthAction();

  return (
    <div className="mx-auto max-w-[1100px]">
      <ScrollProgress />
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={crew.status === "Merekrut" ? "tint" : crew.status === "Rilis" ? "success" : "warning"}>{crew.status}</Pill>
            <span className="text-[13px] text-muted">{crew.nature} · tenggat {crew.deadline}</span>
          </div>
          <h1 className="mt-4 font-display text-[clamp(2.4rem,5vw,3.6rem)] font-light leading-[1.02] tracking-[-0.03em]">{crew.title}</h1>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed">{crew.goal}</p>
          <p className="mt-4 flex items-center gap-2 text-[14px] text-muted"><Avatar handle={crew.owner} size={26} /> Dibuka oleh <CreatorLink handle={crew.owner} /> · {owner.city}</p>
          <p className="mt-2 text-[14px] text-muted">{crew.crafts.map((c) => CRAFT_LABEL[c]).join(" × ")} · <CountUp value={crew.followers + (followers ? 1 : 0)} /> mengikuti perjalanan proyek</p>
          <Button className="mt-5" variant={followers ? "secondary" : "outline"} onClick={() => run({ type: "ikuti", handle: `crew:${slug}`, to: crew.title }, () => useSession.getState().toggle("following", `crew:${slug}`))}>{followers ? "✓ Mengikuti log" : "Ikuti log proyek"}</Button>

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
          <FeedProvider>
            <OrbitCard crew={crew} />
          </FeedProvider>
          <h2 className="pt-2 heading-3">Slot peran</h2>
          <Stagger className="space-y-3">
          {crew.roles.map((r) => {
            const applied = apps.some((a) => a.crew === slug && a.role === r.title);
            return (
              <StaggerItem key={r.id} className={cn("rounded-[var(--radius-lg)] border p-4 transition-[transform,box-shadow] duration-300", r.filledBy ? "border-line bg-surface" : "border-dashed border-accent/50 bg-tint/30 hover:-translate-y-0.5 hover:shadow-md")}>
                <div className="flex items-start gap-3">
                  {r.filledBy ? <Avatar handle={r.filledBy} size={36} /> : <span className="flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-accent text-accent">+</span>}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{r.title}</p>
                    {r.filledBy ? (
                      <p className="text-[13px] text-muted">diisi <CreatorLink handle={r.filledBy} /></p>
                    ) : (
                      <>
                        <p className="text-[13px] text-muted">{r.skills.join(" · ")} · {r.commitment}</p>
                        {r.beginnerFriendly && <span className="mt-1.5 inline-block rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success">Ramah pemula</span>}
                      </>
                    )}
                  </div>
                  {!r.filledBy && (
                    <Button size="sm" variant={applied ? "secondary" : "primary"} disabled={applied} onClick={() => run({ type: "lamar-crew", crew: slug, crewTitle: crew.title, role: r.title }, () => setApplying(r))}>
                      {applied ? <><Check className="h-4 w-4" /> Terkirim</> : "Lamar"}
                    </Button>
                  )}
                </div>
              </StaggerItem>
            );
          })}
          </Stagger>
          <Reveal className="pt-1 text-[12px] text-faint">Lamar dengan karya sebagai bukti, bukan CV.</Reveal>
        </aside>
      </div>
      <ApplySheet role={applying} crewSlug={slug} crewTitle={crew.title} onClose={() => setApplying(null)} />
    </div>
  );
}

/** Lamar dengan bukti, bukan CV (plan/04 M6.3). */
function ApplySheet({ role, crewSlug, crewTitle, onClose }: { role: RoleSlot | null; crewSlug: string; crewTitle: string; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const apply = useSession((s) => s.apply);
  const toast = useUI((s) => s.toast);
  const portfolio = karyaBy("raka").slice(0, 4);
  const close = () => {
    onClose();
    setTimeout(() => {
      setDone(false);
      setPicked([]);
      setMsg("");
    }, 300);
  };
  return (
    <Sheet open={!!role} onClose={close} label={`Lamar ${role?.title}`}>
      {role && (
        <div className="p-6">
          <AnimatePresence mode="wait">
            {done ? (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="py-6 text-center">
                <svg viewBox="0 0 100 60" className="mx-auto h-20 w-32" aria-hidden>
                  <g transform="rotate(-27 50 30)">
                    <motion.ellipse cx="52" cy="22" rx="30" ry="12" fill="var(--accent)" fillOpacity=".4" initial={{ x: -30 }} animate={{ x: 0 }} transition={{ duration: 1, ease: [0.3, 0, 0, 1] }} />
                    <motion.ellipse cx="48" cy="38" rx="30" ry="12" fill="var(--accent)" initial={{ x: 30 }} animate={{ x: 0 }} transition={{ duration: 1, ease: [0.3, 0, 0, 1] }} />
                  </g>
                </svg>
                <p className="mt-4 font-display text-2xl">Lamaranmu terkirim.</p>
                <p className="mt-2 text-[14px] text-muted">{crewTitle} akan melihat {picked.length} karya sebagai buktimu. Kalau diterima, ini jadi satu koneksi bermakna.</p>
                <Button className="mt-6" onClick={close}>Selesai</Button>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  apply(crewSlug, role.title);
                  setDone(true);
                  toast({ title: `Lamaran ke ${crewTitle} terkirim ✓`, tone: "success" });
                }}
              >
                <p className="eyebrow text-accent">Lamar slot</p>
                <h2 className="mt-2 heading-2">{role.title} · {crewTitle}</h2>
                <p className="mt-1 text-[13.5px] text-muted">{role.skills.join(" · ")} · {role.commitment}</p>
                <p className="mt-5 text-[13px] font-semibold">Pilih karya sebagai bukti</p>
                <p className="text-[12px] text-faint">Demo memakai portfolio Raka sebagai contoh.</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {portfolio.map((k) => {
                    const on = picked.includes(k.id);
                    return (
                      <button key={k.id} type="button" onClick={() => setPicked((p) => (on ? p.filter((x) => x !== k.id) : [...p, k.id]))} aria-pressed={on} className={cn("relative aspect-square overflow-hidden rounded-lg ring-2 transition", on ? "ring-accent" : "ring-transparent")}>
                        <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="h-full w-full" grain={false} />
                        {on && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white"><Check className="h-3 w-3" /></span>}
                      </button>
                    );
                  })}
                </div>
                <label className="mt-5 block">
                  <span className="text-[13px] font-semibold">Pesan singkat</span>
                  <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} placeholder="Kenapa kamu cocok? Ceritakan satu hal yang ingin kamu coba di proyek ini." className="mt-1.5 w-full resize-none rounded-[var(--radius-sm)] border border-line bg-bg p-3 text-[14px] outline-none focus:border-accent" />
                </label>
                <Button type="submit" className="mt-4 w-full" disabled={!picked.length || !msg.trim()}>Kirim lamaran</Button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      )}
    </Sheet>
  );
}
