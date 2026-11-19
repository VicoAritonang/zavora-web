"use client";

import { AnimatePresence, motion, useMotionValue, useTransform } from "motion/react";
import { useMemo, useState } from "react";
import { Clock3, Handshake, RefreshCw, Undo2, X } from "lucide-react";
import { Avatar, Pill } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { findCreator } from "@/lib/data/creators";
import { karyaBy } from "@/lib/data/karya";
import type { Crew, Pelamar } from "@/lib/core/types";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { KartuKreator } from "./KartuKreator";
import { MejaBundar, seatsOf } from "./MejaBundar";
import { useRekrut, type Keputusan } from "./store";

const LABEL: Record<Keputusan, string> = { terima: "Diterima", nanti: "Disimpan untuk nanti", tolak: "Ditolak dengan hormat" };

/**
 * Meja ketua: kartu kreator yang masuk bertumpuk. Geser kanan untuk menerima
 * (kartu terbang ke kursinya di meja bundar), geser kiri untuk menyimpannya.
 * Yang ditolak tetap mendapat catatan terima kasih, bukan diam.
 */
export function MejaKetua({ crew, applicants, hue = 262 }: { crew: Crew; applicants: Pelamar[]; hue?: number }) {
  const decisions = useRekrut((s) => s.decisions[crew.slug]);
  const decide = useRekrut((s) => s.decide);
  const toast = useUI((s) => s.toast);
  const [flipped, setFlipped] = useState(false);
  const [exit, setExit] = useState<Keputusan>("terima");
  const [fresh, setFresh] = useState<string | undefined>();
  const d = useMemo(() => decisions ?? {}, [decisions]);

  const accepted = useMemo(() => {
    const out: Record<string, string> = {};
    for (const a of applicants) if (d[a.handle] === "terima" && !out[a.role]) out[a.role] = a.handle;
    return out;
  }, [applicants, d]);
  // kartu untuk kursi yang masih kosong didahulukan
  const isOpen = (roleId: string) => {
    const r = crew.roles.find((x) => x.id === roleId);
    return !!r && !r.filledBy && !accepted[roleId];
  };
  const pending = applicants.filter((a) => !d[a.handle]).sort((a, b) => Number(isOpen(b.role)) - Number(isOpen(a.role)));
  const cardsByRole = useMemo(() => {
    const out: Record<string, number> = {};
    for (const a of pending) out[a.role] = (out[a.role] ?? 0) + 1;
    return out;
  }, [pending]);
  const top = pending[0];
  const role = top && crew.roles.find((r) => r.id === top.role);
  const seatTaken = !!role && (!!role.filledBy || !!accepted[role.id]);

  const act = (k: Keputusan) => {
    if (!top || !role) return;
    if (k === "terima" && seatTaken) return;
    setExit(k);
    setFlipped(false);
    decide(crew.slug, top.handle, k);
    const name = findCreator(top.handle)?.name ?? top.handle;
    if (k === "terima") {
      setFresh(top.handle);
      toast({ title: `${name} duduk di kursi ${role.title} ✓`, body: "Kontak di balik kartunya kini terbuka untukmu.", tone: "success" });
    } else if (k === "tolak") toast({ title: `Catatan terima kasih terkirim ke ${name.split(" ")[0]}`, body: "Kartunya kembali dengan saran singkat darimu." });
  };

  const decided = applicants.filter((a) => d[a.handle]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="rounded-[var(--radius-xl)] bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--accent)_14%,var(--surface)),var(--surface-sunken))] p-4 sm:p-6">
        <MejaBundar crew={crew} seats={seatsOf(crew, accepted, cardsByRole, fresh)} hue={hue} />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <p className="heading-3">Kartu di meja</p>
          <Pill tone={pending.length ? "tint" : "muted"}>{pending.length} menunggu</Pill>
        </div>
        <div className="relative mx-auto mt-4 h-[400px] w-[260px]">
          {pending.slice(1, 3).map((a, i) => (
            <div key={a.handle} aria-hidden className="absolute inset-x-0 top-0" style={{ transform: `translateY(${(i + 1) * 10}px) scale(${1 - (i + 1) * 0.04}) rotate(${(i % 2 ? 3 : -3) * (i + 1)}deg)`, zIndex: 5 - i }}>
              <KartuKreator handle={a.handle} role={crew.roles.find((r) => r.id === a.role)?.title ?? ""} pitch={a.pitch} karya={karyaBy(a.handle).slice(0, 3).map((k) => k.id)} alamat={{ kota: findCreator(a.handle)?.city ?? "", kanal: a.kanal, jam: a.jam }} />
            </div>
          ))}
          <AnimatePresence custom={exit}>
            {top && role ? (
              <SwipeCard key={top.handle} onSwipe={act} canAccept={!seatTaken} custom={exit}>
                <KartuKreator handle={top.handle} role={role.title} pitch={top.pitch} karya={karyaBy(top.handle).slice(0, 3).map((k) => k.id)} alamat={{ kota: findCreator(top.handle)?.city ?? "", kanal: top.kanal, jam: top.jam }} flipped={flipped} badge={top.when} />
              </SwipeCard>
            ) : (
              <motion.div key="kosong" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex flex-col items-center justify-center rounded-[18px] border-2 border-dashed border-line-strong p-6 text-center">
                <Handshake className="h-8 w-8 text-accent" />
                <p className="mt-3 font-semibold">Meja sudah rapi.</p>
                <p className="mt-1 text-[13px] text-muted">Kartu baru akan muncul di sini begitu ada kreator yang ingin bergabung.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {top && role && (
          <>
            {seatTaken && <p className="mt-3 text-center text-[12.5px] text-warning">Kursi {role.title} sudah terisi. Simpan kartunya untuk proyek berikutnya.</p>}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Button variant="outline" size="sm" icon={<X className="h-4 w-4" />} onClick={() => act("tolak")}>Tolak</Button>
              <Button variant="secondary" size="sm" icon={<Clock3 className="h-4 w-4" />} onClick={() => act("nanti")}>Nanti</Button>
              <Button size="sm" icon={<Handshake className="h-4 w-4" />} disabled={seatTaken} onClick={() => act("terima")}>Terima</Button>
            </div>
            <button type="button" onClick={() => setFlipped((f) => !f)} className="mx-auto mt-3 flex items-center gap-1.5 text-[12.5px] font-semibold text-accent">
              <RefreshCw className="h-3.5 w-3.5" /> Balik kartu: lihat {flipped ? "karya" : "alamat"}
            </button>
            <p className="mt-1 text-center text-[11.5px] text-faint">Geser kartu ke kanan untuk menerima, ke kiri untuk menyimpan.</p>
          </>
        )}

        {decided.length > 0 && (
          <div className="mt-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Sudah diputuskan</p>
            <ul className="mt-2 space-y-1.5">
              {decided.map((a) => (
                <li key={a.handle} className="flex items-center gap-2.5 rounded-xl bg-sunken px-3 py-2">
                  <Avatar handle={a.handle} size={26} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{findCreator(a.handle)?.name}</span>
                    <span className={cn("block text-[11.5px]", d[a.handle] === "terima" ? "text-success" : "text-muted")}>{LABEL[d[a.handle]]} · {crew.roles.find((r) => r.id === a.role)?.title}</span>
                  </span>
                  <button type="button" onClick={() => decide(crew.slug, a.handle, null)} aria-label={`Batalkan keputusan untuk ${findCreator(a.handle)?.name}`} className="rounded-full p-1.5 text-muted hover:bg-surface hover:text-ink">
                    <Undo2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

const exitFor = (k: Keputusan) =>
  k === "terima" ? { x: -260, y: -220, rotate: -24, scale: 0.2, opacity: 0 } : k === "nanti" ? { x: -340, rotate: -18, opacity: 0 } : { y: 260, rotate: 8, opacity: 0 };

function SwipeCard({ children, onSwipe, canAccept, custom }: { children: React.ReactNode; onSwipe: (k: Keputusan) => void; canAccept: boolean; custom: Keputusan }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-14, 14]);
  const yes = useTransform(x, [30, 120], [0, 1]);
  const later = useTransform(x, [-120, -30], [1, 0]);
  return (
    <motion.div
      className="absolute inset-x-0 top-0 z-10 cursor-grab touch-pan-y active:cursor-grabbing"
      style={{ x, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={(_, info) => {
        if ((info.offset.x > 120 || info.velocity.x > 600) && canAccept) onSwipe("terima");
        else if (info.offset.x < -120 || info.velocity.x < -600) onSwipe("nanti");
      }}
      initial={{ y: -30, opacity: 0, scale: 0.96 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      custom={custom}
      variants={{ exit: exitFor }}
      exit="exit"
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
    >
      {children}
      <motion.span aria-hidden style={{ opacity: yes }} className="pointer-events-none absolute left-4 top-6 rotate-[-12deg] rounded-lg border-[3px] border-success px-2 py-0.5 text-[18px] font-black uppercase text-success">Terima</motion.span>
      <motion.span aria-hidden style={{ opacity: later }} className="pointer-events-none absolute right-4 top-6 rotate-[12deg] rounded-lg border-[3px] border-warning px-2 py-0.5 text-[18px] font-black uppercase text-warning">Nanti</motion.span>
    </motion.div>
  );
}
