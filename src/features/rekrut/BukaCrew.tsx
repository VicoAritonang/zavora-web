"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/primitives";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { CRAFT_CHIPS, CRAFT_LABEL } from "@/lib/core/labels";
import type { Craft, Crew, RoleSlot } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { MejaBundar, seatsOf } from "./MejaBundar";
import { useHydrateRekrut, useRekrut } from "./store";

const NATURE: Crew["nature"][] = ["Hobi", "Portfolio", "Berbayar", "Jam"];
const COMMIT = ["2 jam/minggu", "4 jam/minggu", "1 akhir pekan", "Penuh waktu"];
const MAX_SEATS = 6;

interface Draft {
  title: string;
  crafts: Craft[];
  commitment: string;
  beginnerFriendly: boolean;
}

const blank = (): Draft => ({ title: "", crafts: ["ilustrasi"], commitment: COMMIT[0], beginnerFriendly: true });

/** Kumpulkan Crew: tulis proyeknya, susun kursi, lalu kibarkan panji. */
export function BukaCrew() {
  useHydrateRekrut();
  const user = useSession((s) => s.user);
  const run = useAuthAction();
  const create = useRekrut((s) => s.create);
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [nature, setNature] = useState<Crew["nature"]>("Portfolio");
  const [deadline, setDeadline] = useState("");
  const [myRole, setMyRole] = useState("Ketua & penulis");
  const [seats, setSeats] = useState<Draft[]>([{ title: "Ilustrator", crafts: ["ilustrasi"], commitment: COMMIT[1], beginnerFriendly: true }, { title: "Komposer", crafts: ["musik"], commitment: COMMIT[0], beginnerFriendly: false }]);
  const [raised, setRaised] = useState<Crew | null>(null);

  const roles: RoleSlot[] = [
    { id: "r0", title: myRole || "Ketua", crafts: user?.crafts ?? ["desain"], skills: [], commitment: "Ketua", beginnerFriendly: false, filledBy: DEMO_HANDLE },
    ...seats.map((s, i) => ({ id: `r${i + 1}`, title: s.title || `Kursi ${i + 1}`, crafts: s.crafts, skills: s.crafts.map((c) => CRAFT_LABEL[c]), commitment: s.commitment, beginnerFriendly: s.beginnerFriendly })),
  ];
  const preview: Crew = {
    slug: `c-draf`,
    title: title || "Crew tanpa nama",
    goal,
    owner: DEMO_HANDLE,
    status: "Merekrut",
    nature,
    deadline: deadline || "Fleksibel",
    crafts: Array.from(new Set(roles.flatMap((r) => r.crafts))),
    roles,
    log: [{ when: "baru saja", text: "Panji dikibarkan. Kursi dibuka." }],
    followers: 0,
  };
  const valid = title.trim().length > 1 && goal.trim().length > 3 && seats.length > 0 && seats.every((s) => s.title.trim());
  const patch = (i: number, p: Partial<Draft>) => setSeats((list) => list.map((s, j) => (j === i ? { ...s, ...p } : s)));

  const submit = () =>
    run({ type: "buka-crew", title: preview.title }, () => {
      const crew = { ...preview, slug: `c-${Date.now().toString(36)}` };
      create(crew);
      setRaised(crew);
    });

  return (
    <div className="mx-auto max-w-[1100px]">
      <Eyebrow>Kumpulkan Crew</Eyebrow>
      <h1 className="mt-3 heading-1">Kibarkan panjimu, siapkan kursinya.</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-muted">Tulis proyeknya dalam satu kalimat, susun kursi yang kamu butuhkan. Kreator yang tertarik akan mengirim kartu ke mejamu di <Link href="/crew/markas" className="font-semibold text-accent">Markas</Link>.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_420px]">
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) submit();
          }}
        >
          <label className="block">
            <span className="text-[13px] font-semibold">Nama proyek</span>
            <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 40))} placeholder="mis. Komik Pendek Pasar Malam" className="mt-1.5 h-12 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3 font-display text-[18px] outline-none focus:border-accent" />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Tujuan, satu kalimat</span>
            <textarea value={goal} onChange={(e) => setGoal(e.target.value.slice(0, 140))} rows={2} placeholder="Apa yang akan kalian rilis, dan kapan?" className="mt-1.5 w-full resize-none rounded-[var(--radius-sm)] border border-line bg-surface p-3 text-[14px] outline-none focus:border-accent" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="text-[13px] font-semibold">Sifat</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Sifat Crew">
                {NATURE.map((n) => (
                  <button key={n} type="button" aria-pressed={nature === n} onClick={() => setNature(n)} className={cn("rounded-full border px-3 py-1.5 text-[13px] font-medium", nature === n ? "border-accent bg-tint text-accent-soft-fg" : "border-line bg-surface")}>{n}</button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="text-[13px] font-semibold">Tenggat</span>
              <input value={deadline} onChange={(e) => setDeadline(e.target.value.slice(0, 24))} placeholder="mis. 20 Des 2026" className="mt-1.5 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[14px] outline-none focus:border-accent" />
            </label>
          </div>
          <label className="block">
            <span className="text-[13px] font-semibold">Kursimu sebagai ketua</span>
            <input value={myRole} onChange={(e) => setMyRole(e.target.value.slice(0, 28))} className="mt-1.5 h-10 w-full max-w-sm rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[14px] outline-none focus:border-accent" />
          </label>

          <div>
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-semibold">Kursi yang dibuka <span className="tabular text-faint">{seats.length}/{MAX_SEATS - 1}</span></p>
              <Button type="button" size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} disabled={seats.length >= MAX_SEATS - 1} onClick={() => setSeats((l) => [...l, blank()])}>Tambah kursi</Button>
            </div>
            <ul className="mt-3 space-y-3">
              <AnimatePresence initial={false}>
                {seats.map((s, i) => (
                  <motion.li key={i} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className="rounded-[var(--radius-lg)] border border-dashed border-accent/50 bg-tint/30 p-4">
                    <div className="flex items-center gap-2">
                      <input value={s.title} onChange={(e) => patch(i, { title: e.target.value.slice(0, 28) })} aria-label={`Nama kursi ${i + 1}`} placeholder="Nama peran, mis. Pixel artist" className="h-10 flex-1 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[14px] font-semibold outline-none focus:border-accent" />
                      <button type="button" onClick={() => setSeats((l) => l.filter((_, j) => j !== i))} aria-label={`Hapus kursi ${s.title || i + 1}`} className="rounded-full p-2 text-muted hover:bg-surface hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Craft">
                      {CRAFT_CHIPS.slice(0, 10).map((c) => {
                        const on = s.crafts.includes(c.id);
                        return (
                          <button key={c.id} type="button" aria-pressed={on} onClick={() => patch(i, { crafts: on ? s.crafts.filter((x) => x !== c.id) : [...s.crafts, c.id].slice(-2) })} className={cn("rounded-full border px-2.5 py-1 text-[12px] font-medium", on ? "border-accent bg-surface text-accent-soft-fg" : "border-line bg-surface/60 text-muted")}>{c.label}</button>
                        );
                      })}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {COMMIT.map((c) => (
                        <button key={c} type="button" aria-pressed={s.commitment === c} onClick={() => patch(i, { commitment: c })} className={cn("rounded-full px-2.5 py-1 text-[12px] font-medium", s.commitment === c ? "bg-accent text-on-accent" : "bg-surface text-muted")}>{c}</button>
                      ))}
                      <label className="ml-auto flex items-center gap-1.5 text-[12.5px] font-semibold text-success">
                        <input type="checkbox" checked={s.beginnerFriendly} onChange={(e) => patch(i, { beginnerFriendly: e.target.checked })} className="accent-[var(--success)]" /> Ramah pemula
                      </label>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={!valid}>⚑ Kibarkan panji & buka kursi</Button>
            <Button
              type="button"
              variant="ghost"
              icon={<Sparkles className="h-4 w-4" />}
              onClick={() => window.dispatchEvent(new CustomEvent("jev:run", { detail: "bikin crew buat game horor kos-kosan, butuh pixel artist, musisi dan penulis" }))}
            >
              Minta Zavai menyusunkan
            </Button>
          </div>
          {!user && <p className="text-[12.5px] text-muted">Kamu akan diminta masuk dulu. Rancanganmu tetap di sini.</p>}
        </form>

        <aside className="lg:sticky lg:top-20 lg:h-fit">
          <div className="overflow-hidden rounded-[var(--radius-xl)] border border-line bg-surface">
            <div className="flex items-center gap-3 border-b border-line p-4">
              <Panji title={preview.title} />
              <div className="min-w-0">
                <p className="truncate font-display text-[1.4rem] leading-tight">{preview.title}</p>
                <p className="truncate text-[12.5px] text-muted">{nature} · {preview.deadline} · {preview.crafts.map((c) => CRAFT_LABEL[c]).join(" × ")}</p>
              </div>
            </div>
            <div className="bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--accent)_14%,var(--surface)),var(--surface-sunken))] p-4">
              <MejaBundar crew={preview} seats={seatsOf(preview)} />
            </div>
            <p className="p-4 text-[13.5px] text-muted">{goal || "Tujuan proyekmu tampil di sini. Pendek lebih baik."}</p>
          </div>
          <p className="mt-2 text-center text-[12px] text-faint">Pratinjau meja bundar: begini Crew-mu terlihat oleh kreator lain.</p>
        </aside>
      </div>

      <AnimatePresence>
        {raised && (
          <motion.div className="fixed inset-0 z-[90] flex items-center justify-center bg-[var(--scrim)] p-6 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="w-full max-w-md rounded-[var(--radius-xl)] border border-line bg-surface p-6 text-center shadow-lg" initial={{ y: 30, scale: 0.96 }} animate={{ y: 0, scale: 1 }}>
              <div className="relative mx-auto h-44 w-40">
                <span className="absolute bottom-0 left-6 h-full w-1.5 rounded-full bg-ink/70" />
                <motion.div className="absolute left-7" initial={{ top: "78%" }} animate={{ top: "4%" }} transition={{ duration: 1.4, ease: [0.3, 0, 0, 1] }}>
                  <svg viewBox="0 0 110 70" className="bendera-wave h-[70px] w-[110px]" aria-hidden>
                    <path d="M0 0 H110 L92 35 L110 70 H0 Z" fill="var(--accent)" />
                    <text x={44} y={42} textAnchor="middle" fontSize={20} fill="var(--accent-fg)">⚑</text>
                  </svg>
                </motion.div>
              </div>
              <p className="mt-4 font-display text-2xl">Panji {raised.title} berkibar.</p>
              <p className="mt-2 text-[14px] text-muted">{raised.roles.length - 1} kursi terbuka. Kartu kreator pertama biasanya datang dalam hitungan detik di showcase.</p>
              <div className="mt-6 flex justify-center gap-2">
                <Button variant="ghost" onClick={() => setRaised(null)}>Tetap di sini</Button>
                <ButtonLink href="/crew/markas">Ke Markas Ketua</ButtonLink>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Panji({ title }: { title: string }) {
  const initial = title.trim().charAt(0).toUpperCase() || "⚑";
  return (
    <svg viewBox="0 0 44 56" className="h-12 w-10 shrink-0" aria-hidden>
      <rect x={2} y={0} width={3} height={56} rx={1.5} fill="var(--text-muted)" />
      <g className="bendera-wave">
        <path d="M5 4 H42 L34 18 L42 32 H5 Z" fill="var(--accent)" />
        <text x={20} y={23} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--accent-fg)">{initial}</text>
      </g>
    </svg>
  );
}
