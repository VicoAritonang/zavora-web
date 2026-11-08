"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Check, Sparkles, Trophy } from "lucide-react";
import { Countdown } from "@/components/feed/CommunityCards";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { Avatar, Chip, CreatorLink, Pill } from "@/components/ui/primitives";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { CountUp, ScrollProgress, Stagger, StaggerItem } from "@/components/ui/motion";
import { findJam } from "@/lib/data/community";
import { findCreator } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { CRAFT_LABEL } from "@/lib/core/labels";
import type { Craft } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";

type Tab = "entri" | "tim" | "diskusi" | "aturan";

export function JamView({ slug }: { slug: string }) {
  const jam = findJam(slug)!;
  const [tab, setTab] = useState<Tab>("entri");
  const [craft, setCraft] = useState<Craft | null>(null);
  const [votes, setVotes] = useState<string[]>([]);
  const run = useAuthAction();
  const joined = useSession((s) => s.jams.includes(slug));
  const toggle = useSession((s) => s.toggle);
  const entries = karya.filter((k) => k.jam === slug || (slug === "jam-47-hujan" && k.tags.includes("hujan")) || (slug !== "jam-47-hujan" && k.craft === "game"));
  const shown = craft ? entries.filter((k) => k.craft === craft) : entries;
  const crafts = Array.from(new Set(entries.map((k) => k.craft)));

  return (
    <div className="mx-auto max-w-[1100px]">
      <ScrollProgress />
      <header className="relative overflow-hidden rounded-[var(--radius-xl)] bg-night p-6 text-paper sm:p-10" data-theme="dark">
        <div aria-hidden className="absolute -right-32 -top-32 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,rgba(107,53,255,0.5),transparent_62%)] blur-2xl [animation:orb-drift_24s_ease-in-out_infinite]" />
        <div aria-hidden className="absolute -bottom-40 -left-24 h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgba(201,184,255,0.22),transparent_65%)] blur-2xl [animation:orb-drift_32s_ease-in-out_infinite_reverse]" />
        <div className="relative flex flex-wrap items-center gap-2">
          <Pill className="!bg-white/10 !text-lavender">Jam {jam.kind}</Pill>
          {jam.status === "berlangsung" ? <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#5fd3a2]"><span className="h-1.5 w-1.5 rounded-full bg-[#5fd3a2] [animation:pulse-dot_2.4s_ease-in-out_infinite]" /> Berlangsung</span> : <span className="text-[12.5px] font-semibold text-[#f2c46d]">Periode vote</span>}
          {jam.sponsor && <span className="text-[12.5px] text-white/50">· disponsori {jam.sponsor}</span>}
        </div>
        <div className="relative mt-6 flex flex-wrap items-end gap-x-6 gap-y-2">
          <motion.span initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.3, 0, 0, 1] }} className="font-display text-[clamp(5rem,14vw,9rem)] font-light leading-[0.8] tracking-[-0.05em]">#{jam.number}</motion.span>
          <motion.span initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.3, 0, 0, 1] }} className="pb-2 font-display text-[clamp(2.4rem,6vw,4rem)] italic leading-none text-lavender">{jam.theme}</motion.span>
        </div>
        <p className="relative mt-6 max-w-2xl text-[16px] leading-relaxed text-white/70">{jam.brief}</p>
        <div className="relative mt-8 flex flex-wrap items-end gap-8">
          {jam.status === "berlangsung" && (
            <div data-jev="jam-timer">
              <p className="eyebrow text-white/45">Sisa waktu</p>
              <Countdown hours={jam.endsInHours} className="mt-1 text-[clamp(2rem,5vw,3.2rem)] font-light tracking-tight" />
            </div>
          )}
          <div className="tabular text-[14px] text-white/60"><b className="text-2xl font-light text-white"><CountUp value={jam.entries} /></b> entri<br />{jam.crafts} craft</div>
          <Button size="lg" className={cn("ml-auto", joined ? "!bg-white/10 !text-white" : "!bg-lavender !text-night")} icon={joined ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />} onClick={() => run({ type: "ikut-jam", slug, label: `Jam #${jam.number}` }, () => toggle("jams", slug))}>
            {joined ? "Kamu ikut · kirim entri" : "Ikut Jam"}
          </Button>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Bagian Jam" value={tab} onChange={setTab} options={[{ value: "entri", label: "Entri" }, { value: "tim", label: "Cari tim" }, { value: "diskusi", label: "Diskusi" }, { value: "aturan", label: "Aturan & hadiah" }]} />
        {joined && <ButtonLink href={`/buat?jam=${slug}`} size="sm">Kirim entri</ButtonLink>}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-5">
          {tab === "entri" && (
            <>
              <div className="flex flex-wrap gap-1.5">
                <Chip as="button" active={!craft} onClick={() => setCraft(null)}>Semua</Chip>
                {crafts.map((c) => <Chip key={c} as="button" active={craft === c} onClick={() => setCraft(c)}>{CRAFT_LABEL[c]}</Chip>)}
              </div>
              <Stagger key={craft ?? "semua"} className="mt-5 columns-2 gap-4 md:columns-3 [&>*]:mb-6">
                {shown.map((k) => (
                  <StaggerItem key={k.id} className="break-inside-avoid">
                    <KaryaTile karya={k} />
                    {jam.status === "voting" && (
                      <motion.button whileTap={{ scale: 0.94 }} type="button" onClick={() => run({ type: "aku-juga-mau", id: `vote-${k.id}`, title: k.title }, () => setVotes((v) => (v.includes(k.id) ? v.filter((x) => x !== k.id) : [...v, k.id])))} className={cn("mt-2 w-full rounded-full border py-1.5 text-[13px] font-semibold transition-colors", votes.includes(k.id) ? "border-accent bg-tint text-accent" : "border-line hover:border-line-strong")}>
                        {votes.includes(k.id) ? "✓ Kamu vote" : "Vote"}
                      </motion.button>
                    )}
                  </StaggerItem>
                ))}
              </Stagger>
              <div className="mt-4 rounded-[var(--radius-lg)] border border-dashed border-line-strong p-5 text-[14px] text-muted">
                <Trophy className="mb-2 h-5 w-5 text-warning" />
                Setelah Jam ditutup, <b className="text-ink">Kurator Pameran</b> AI menyusun entri menjadi pameran berdasarkan rasa (pembuka → klimaks → penutup) dan menulis draf label dinding yang ditinjau host. Pameran berjalan di engine Dunia yang sama dengan Zavora Adventure.
              </div>
            </>
          )}
          {tab === "tim" && (
            <Stagger as="ul" className="grid gap-3 sm:grid-cols-2">
              {["bima", "dimas.px", "intan", "fajar.3d"].map((h, i) => {
                const c = findCreator(h)!;
                return (
                  <StaggerItem as="li" key={h} className="flex items-center gap-4 rounded-[var(--radius-lg)] border border-line bg-surface p-4 transition-shadow hover:shadow-md">
                    <Avatar handle={h} size={44} />
                    <div className="min-w-0 flex-1">
                      <CreatorLink handle={h} />
                      <p className="text-[13px] text-muted">{c.role} · {c.city}</p>
                      <p className="mt-1 text-[12.5px] font-semibold text-accent">Mencari: {["pixel artist & komposer", "programmer", "tim untuk 48 jam", "game designer"][i]}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => run({ type: "lamar-crew", crew: "kos-angker-studio", crewTitle: `tim Jam #${jam.number}`, role: "Anggota" })}>Ajak</Button>
                  </StaggerItem>
                );
              })}
            </Stagger>
          )}
          {tab === "diskusi" && (
            <ul className="space-y-4">
              {[
                ["nadia", "Ingat: hujan bukan cuma visual. Ada yang mau coba suara hujan di atap seng?"],
                ["dita", "Aku buka stem rekaman hujan Malioboro, bebas dipakai untuk Jam ini."],
                ["laras", "Ada yang mau kolaborasi cerpen × ilustrasi? Kategori lintas disiplin dapat hadiah sendiri."],
              ].map(([h, b]) => (
                <li key={b} className="flex gap-3"><Avatar handle={h} size={34} /><div><CreatorLink handle={h} /><p className="text-[15px]">{b}</p></div></li>
              ))}
            </ul>
          )}
          {tab === "aturan" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6">
                <p className="heading-3">Aturan</p>
                <ul className="mt-3 space-y-2 text-[14.5px]">
                  <li>• Semua craft boleh ikut, solo atau Crew.</li>
                  <li>• Karya dibuat selama periode Jam.</li>
                  <li>• Label AI wajib diisi jujur.</li>
                  <li>• Streak bisa dibekukan 1×/bulan. Istirahat itu sehat.</li>
                </ul>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-accent/25 bg-tint/50 p-6">
                <p className="heading-3">Hadiah</p>
                <p className="mt-3 text-[15px]">{jam.prize ?? "Sorotan di beranda + Signal Jam"}</p>
                <p className="mt-2 text-[13px] text-muted">Kategori: Pilihan Juri · Pilihan Komunitas · Lintas Disiplin · Pendatang Baru</p>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
