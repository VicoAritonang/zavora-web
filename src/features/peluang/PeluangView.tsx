"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Check, EyeOff } from "lucide-react";
import { Pill, Progress } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { findPeluang } from "@/lib/data/community";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { useAuthAction } from "@/lib/stores/intent";
import { cn } from "@/lib/utils";
import { KirimKartu, type Target } from "@/features/rekrut/KirimKartu";
import { useHydrateRekrut } from "@/features/rekrut/store";

/**
 * Alur kandidat (plan/06 §7.7, Quiet Precision §02 "Pindah tab, bingkainya diam"):
 * hanya isi yang berganti; saat maju satu tahap, hanya baris itu yang berkedip.
 */
export function PeluangView({ id }: { id: string }) {
  useHydrateRekrut();
  const p = findPeluang(id)!;
  const [card, setCard] = useState<Target | null>(null);
  const [stage, setStage] = useState(0); // indeks tahap yang sedang dikerjakan
  const [view, setView] = useState<string>(p.stages[0]);
  const [answer, setAnswer] = useState("");
  const [flash, setFlash] = useState<number | null>(null);
  const run = useAuthAction();

  const advance = () => {
    const next = Math.min(p.stages.length - 1, stage + 1);
    setStage(next);
    setFlash(stage);
    setView(p.stages[next]);
    setTimeout(() => setFlash(null), 1300);
  };

  const status = (i: number) => (i < stage ? "Selesai" : i === stage ? (i === p.stages.indexOf("Trial") ? "72%" : "Berjalan") : "Menunggu");

  return (
    <div className="mx-auto grid max-w-[1100px] gap-8 lg:grid-cols-[1fr_380px]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Pill>◆ {p.type}</Pill>
          {p.blindReview && <Pill tone="muted"><EyeOff className="h-3 w-3" /> Review buta</Pill>}
        </div>
        <h1 className="mt-4 heading-1">{p.title}</h1>
        <p className="mt-1 text-[15px] text-muted">{p.org} · {p.location}</p>
        <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-line py-4 text-[14px]">
          <div><dt className="text-muted">Fee</dt><dd className="tabular font-semibold">{p.fee}</dd></div>
          <div><dt className="text-muted">Tenggat</dt><dd className="tabular font-semibold">{p.deadline}</dd></div>
          <div><dt className="text-muted">Craft</dt><dd className="font-semibold">{p.crafts.map((c) => CRAFT_LABEL[c]).join(", ")}</dd></div>
        </dl>
        <p className="mt-6 text-[16px] leading-relaxed">{p.description}</p>
        <div className="mt-6 rounded-[var(--radius-lg)] border border-line bg-surface p-5">
          <p className="eyebrow text-muted">Rubrik penilaian (transparan untuk kandidat)</p>
          <ul className="mt-3 space-y-3 text-[14px]">
            {([["Cara berpikir & alasan", 40], ["Kualitas eksekusi", 35], ["Konsistensi Jejak proses", 25]] as const).map(([label, w], i) => (
              <li key={label}>
                <span className="flex justify-between"><span>{label}</span><span className="tabular text-muted">{w}%</span></span>
                <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-tint">
                  <motion.span
                    className="block h-full origin-left rounded-full bg-accent"
                    style={{ width: `${w}%` }}
                    initial={{ scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.12, duration: 0.9, ease: [0.3, 0, 0, 1] }}
                  />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11.5px] text-faint">Draf rubrik disarankan AI dari deskripsi peran, disetujui perekrut.</p>
        </div>
      </div>

      <aside className="h-fit rounded-[var(--radius-xl)] border border-line bg-surface p-5 shadow-sm lg:sticky lg:top-20">
        <div className="flex items-center justify-between">
          <p className="eyebrow text-muted">Zavora · {p.type}</p>
          <span className="rounded-full bg-tint px-2.5 py-1 text-[11.5px] font-semibold text-accent-soft-fg">● {stage === p.stages.length - 1 ? "Kerja bareng" : "Berjalan"}</span>
        </div>
        <p className="mt-3 text-[17px] font-medium">Perjalananmu di peluang ini</p>
        <div className="mt-3 flex items-center gap-3">
          <Progress value={(stage + (stage === p.stages.indexOf("Trial") ? 0.72 : 0)) / (p.stages.length - 1 || 1)} label="Progres lamaran" />
        </div>
        <ul className="mt-3 divide-y divide-line">
          {p.stages.map((s, i) => (
            <li key={s} className={cn("flex items-center justify-between py-3 text-[14px]", flash === i && "flash-row")}>
              <span className="flex items-center gap-2.5">
                <span className={cn("flex h-5 w-5 items-center justify-center rounded-full", i < stage ? "bg-accent text-on-accent" : i === stage ? "border-2 border-accent" : "border border-line-strong")}>{i < stage && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                {s}
              </span>
              <span className={cn("tabular text-[13px]", i < stage ? "text-ink" : "text-muted")}>{status(i)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4">
          <Segmented size="sm" label="Tahap" value={view} onChange={setView} options={p.stages.map((s) => ({ value: s, label: s.split(" ")[0] }))} />
        </div>
        {/* bingkai diam: tinggi tetap, hanya isi yang berganti */}
        <div className="mt-3 min-h-[188px] rounded-2xl bg-sunken p-4">
          <AnimatePresence mode="wait">
            <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              {view === "Challenge" ? (
                <>
                  <p className="text-[14px] font-semibold">{p.challenge}</p>
                  <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={3} placeholder="Jawabanmu + proses berpikirnya…" className="mt-3 w-full resize-none rounded-xl border border-line bg-surface p-3 text-[13.5px] outline-none focus:border-accent" />
                </>
              ) : view === "Trial" ? (
                <p className="text-[14px]">Proyek berbayar kecil 3 hari. Dana ditahan (escrow) sampai milestone disetujui. <span className="text-muted">Pembayaran disimulasikan.</span></p>
              ) : view === "Kerja Bareng" ? (
                <p className="text-[14px]">Kontrak dimulai. Kandidat yang tidak terpilih tetap mendapat feedback dan Signal.</p>
              ) : (
                <p className="text-[14px]">Lihat lebih dalam: tim, cara kerja, dan contoh proyek. Pelamar dinilai dari karya & Signal. <b>{p.applicants}</b> orang sudah melihat.</p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <Button
          className="mt-4 w-full"
          disabled={view === "Challenge" && stage === p.stages.indexOf("Challenge") && !answer.trim()}
          onClick={() =>
            stage === 0
              ? run({ type: "kirim-kartu", crew: p.id, crewTitle: p.org, role: p.title }, () => setCard({ crew: p.id, crewTitle: p.org, role: p.title, captain: p.org }))
              : run({ type: "lamar-crew", crew: p.id, crewTitle: p.org, role: p.title }, advance)
          }
        >
          {stage === 0 ? "Kirim kartu kreator" : stage === p.stages.length - 1 ? "Selamat bekerja bareng" : `Lanjut ke ${p.stages[stage + 1]}`}
        </Button>
        <p className="mt-2 text-center text-[11.5px] text-faint">Sample, bukan data nyata.</p>
      </aside>
      <KirimKartu target={card} onClose={() => setCard(null)} onSent={advance} />
    </div>
  );
}
