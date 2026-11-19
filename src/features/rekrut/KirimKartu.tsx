"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check, Eye, Handshake, Inbox, RefreshCw } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { SYMBOL_BOTTOM, SYMBOL_TOP } from "@/components/brand/Brand";
import { Avatar } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { getKarya, karyaBy } from "@/lib/data/karya";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { KartuKreator } from "./KartuKreator";
import { stageOf, useRekrut, useTicker, type SentCard } from "./store";

export interface Target {
  crew: string;
  crewTitle: string;
  role: string;
  /** penerima kartu: handle ketua, atau nama organisasi untuk Peluang */
  captain: string;
  hue?: number;
}

const KANAL = ["DM Zavora", "Email", "WhatsApp lewat Zavora", "Instagram"];
const JAM = ["2 jam/minggu", "3 jam/minggu", "5 jam/minggu", "1 akhir pekan", "Penuh waktu"];

type Phase = "susun" | "balik" | "masuk" | "segel" | "terbang" | "terkirim";

export function captainName(t: Pick<Target, "captain">) {
  return findCreator(t.captain)?.name.split(" ")[0] ?? t.captain;
}

/** Kirim kartu kreator ke meja ketua (plan/04 M6.3: bukti, bukan CV). */
export function KirimKartu({ target, onClose, onSent }: { target: Target | null; onClose: () => void; onSent?: (t: Target) => void }) {
  const reduced = useReducedMotion();
  const rak = useSession((s) => s.rak);
  const apply = useSession((s) => s.apply);
  const send = useRekrut((s) => s.send);
  const saved = useRekrut((s) => s.alamat);
  const toast = useUI((s) => s.toast);
  const [phase, setPhase] = useState<Phase>("susun");
  const [picked, setPicked] = useState<string[]>([]);
  const [pitch, setPitch] = useState("");
  const [alamat, setAlamat] = useState(saved);
  const [back, setBack] = useState(false);
  const [sentAt, setSentAt] = useState<SentCard | null>(null);
  const portfolio = useMemo(() => Array.from(new Set([...rak, ...karyaBy("raka").map((k) => k.id)])).filter((id) => getKarya(id)).slice(0, 8), [rak]);

  const close = () => {
    onClose();
    window.setTimeout(() => {
      setPhase("susun");
      setPicked([]);
      setPitch("");
      setBack(false);
      setSentAt(null);
    }, 300);
  };

  const fire = () => {
    if (!target) return;
    const card = { crew: target.crew, crewTitle: target.crewTitle, role: target.role, pitch: pitch.trim(), karya: picked, alamat };
    send(card);
    apply(target.crew, target.role);
    setSentAt({ ...card, at: Date.now() });
    onSent?.(target);
    if (reduced) {
      setPhase("terkirim");
      return;
    }
    setPhase("balik");
  };

  // urutan animasi pengiriman
  useEffect(() => {
    const next: Partial<Record<Phase, [Phase, number]>> = { balik: ["masuk", 750], masuk: ["segel", 850], segel: ["terbang", 750], terbang: ["terkirim", 900] };
    const step = next[phase];
    if (!step) return;
    const t = window.setTimeout(() => setPhase(step[0]), step[1]);
    return () => window.clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase === "terkirim" && target) toast({ title: `Kartumu sampai di meja ${captainName(target)} ✓`, tone: "success" });
  }, [phase, target, toast]);

  const animating = phase !== "susun" && phase !== "terkirim";
  const inEnvelope = phase === "masuk" || phase === "segel" || phase === "terbang";

  return (
    <Sheet open={!!target} onClose={close} label={target ? `Kirim kartu untuk ${target.role}` : "Kirim kartu"}>
      {target && (
        <div className="p-6">
          {phase === "susun" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fire();
              }}
            >
              <p className="eyebrow text-accent">Kirim kartu kreator</p>
              <h2 className="mt-1 heading-2">{target.role} · {target.crewTitle}</h2>
              <p className="mt-1 text-[13px] text-muted">Kartumu akan tergeletak di meja {captainName(target)}. Karya jadi bukti, bukan CV.</p>

              <div className="mx-auto mt-5 w-[200px]">
                <KartuKreator handle={DEMO_HANDLE} role={target.role} pitch={pitch} karya={picked} alamat={alamat} flipped={back} />
              </div>
              <button type="button" onClick={() => setBack((b) => !b)} className="mx-auto mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-accent">
                <RefreshCw className="h-3.5 w-3.5" /> Balik kartu: lihat {back ? "depan" : "alamat"}
              </button>

              <p className="mt-5 text-[13px] font-semibold">Pilih maks. 3 karya sebagai bukti</p>
              <p className="text-[12px] text-faint">Demo memakai karya di Rak-mu dan portfolio Raka sebagai contoh.</p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {portfolio.map((id) => {
                  const k = getKarya(id)!;
                  const on = picked.includes(id);
                  return (
                    <button key={id} type="button" aria-pressed={on} aria-label={k.title} onClick={() => { setBack(false); setPicked((p) => (on ? p.filter((x) => x !== id) : p.length < 3 ? [...p, id] : p)); }} className={cn("relative aspect-square overflow-hidden rounded-lg ring-2 transition", on ? "ring-accent" : "ring-transparent")}>
                      <KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} sizes="96px" />
                      {on && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-on-accent"><Check className="h-3 w-3" /></span>}
                    </button>
                  );
                })}
              </div>

              <label className="mt-5 block">
                <span className="text-[13px] font-semibold">Pesan singkat</span>
                <textarea value={pitch} onFocus={() => setBack(false)} onChange={(e) => setPitch(e.target.value.slice(0, 180))} rows={3} placeholder="Kenapa kamu cocok? Ceritakan satu hal yang ingin kamu coba di proyek ini." className="mt-1.5 w-full resize-none rounded-[var(--radius-sm)] border border-line bg-bg p-3 text-[14px] outline-none focus:border-accent" />
              </label>

              <fieldset className="mt-4" onFocus={() => setBack(true)}>
                <legend className="text-[13px] font-semibold">Alamat di balik kartu</legend>
                <input value={alamat.kota} onChange={(e) => setAlamat((a) => ({ ...a, kota: e.target.value }))} aria-label="Kota" placeholder="Kota" className="mt-1.5 h-10 w-full rounded-[var(--radius-sm)] border border-line bg-bg px-3 text-[14px] outline-none focus:border-accent" />
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Cara dihubungi">
                  {KANAL.map((k) => (
                    <button key={k} type="button" aria-pressed={alamat.kanal === k} onClick={() => { setBack(true); setAlamat((a) => ({ ...a, kanal: k })); }} className={cn("rounded-full border px-2.5 py-1 text-[12px] font-medium", alamat.kanal === k ? "border-accent bg-tint text-accent-soft-fg" : "border-line")}>{k}</button>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Waktu luang">
                  {JAM.map((k) => (
                    <button key={k} type="button" aria-pressed={alamat.jam === k} onClick={() => { setBack(true); setAlamat((a) => ({ ...a, jam: k })); }} className={cn("rounded-full border px-2.5 py-1 text-[12px] font-medium", alamat.jam === k ? "border-accent bg-tint text-accent-soft-fg" : "border-line")}>{k}</button>
                  ))}
                </div>
              </fieldset>

              <Button type="submit" className="mt-5 w-full" disabled={!picked.length || !pitch.trim()}>Kirim kartu</Button>
            </form>
          )}

          {animating && (
            <div className="relative flex h-[420px] items-center justify-center overflow-hidden" aria-live="polite">
              <p className="absolute top-0 text-center text-[13px] font-semibold text-muted">
                {phase === "balik" ? "Menulis alamat di balik kartu…" : phase === "masuk" ? "Memasukkan ke amplop…" : phase === "segel" ? "Disegel" : `Terbang ke meja ${captainName(target)}…`}
              </p>
              <motion.div
                className="relative h-[170px] w-[250px]"
                animate={phase === "terbang" ? { x: 240, y: -320, rotate: 18, scale: 0.35, opacity: 0 } : { x: 0, y: 40, rotate: 0, scale: 1, opacity: 1 }}
                transition={phase === "terbang" ? { duration: 0.85, ease: [0.5, 0, 0.75, 0] } : { duration: 0.3 }}
              >
                {/* punggung amplop */}
                <motion.div className="absolute inset-0 rounded-[10px]" style={{ background: `hsl(${target.hue ?? 262} 45% 78%)` }} initial={{ opacity: 0, y: 60 }} animate={{ opacity: inEnvelope ? 1 : 0, y: inEnvelope ? 0 : 60 }} transition={{ duration: 0.35 }} />
                {/* kartu */}
                <motion.div
                  className="absolute left-1/2 w-[150px] -translate-x-1/2"
                  initial={{ y: -230 }}
                  animate={inEnvelope ? { y: -12, scale: 0.86 } : { y: -230, scale: 1 }}
                  transition={{ type: "spring", stiffness: 160, damping: 20 }}
                >
                  <KartuKreator handle={DEMO_HANDLE} role={target.role} pitch={pitch} karya={picked} alamat={alamat} flipped />
                </motion.div>
                {/* kantong depan */}
                <motion.svg viewBox="0 0 250 170" className="absolute inset-0 h-full w-full" initial={{ opacity: 0, y: 60 }} animate={{ opacity: inEnvelope ? 1 : 0, y: inEnvelope ? 0 : 60 }} transition={{ duration: 0.35 }} aria-hidden>
                  <path d="M0 40 L125 112 L250 40 V160 Q250 170 240 170 H10 Q0 170 0 160 Z" fill={`hsl(${target.hue ?? 262} 50% 86%)`} />
                  <path d="M0 170 L110 100 M250 170 L140 100" stroke="#000" strokeOpacity={0.08} strokeWidth={2} />
                </motion.svg>
                {/* tutup amplop */}
                <motion.svg
                  viewBox="0 0 250 100"
                  className="absolute inset-x-0 top-0 h-[100px] w-full origin-top"
                  style={{ transformPerspective: 600 }}
                  initial={{ rotateX: 180, opacity: 0 }}
                  animate={{ rotateX: phase === "segel" || phase === "terbang" ? 0 : 180, opacity: inEnvelope ? 1 : 0 }}
                  transition={{ duration: 0.45, ease: [0.3, 0, 0, 1] }}
                  aria-hidden
                >
                  <path d="M0 0 H250 L125 92 Z" fill={`hsl(${target.hue ?? 262} 42% 72%)`} />
                </motion.svg>
                {/* segel lilin */}
                <AnimatePresence>
                  {(phase === "segel" || phase === "terbang") && (
                    <motion.span className="absolute left-1/2 top-[66px] flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-[#b3263e] shadow-[0_3px_0_#7d1529]" initial={{ scale: 2.4, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.25 }}>
                      <svg viewBox="0 0 100 100" className="h-7 w-7" fill="#ffd9de" aria-hidden>
                        <path d={SYMBOL_BOTTOM} opacity="0.7" />
                        <path d={SYMBOL_TOP} />
                      </svg>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
              <span className="absolute bottom-2 right-2 flex items-center gap-2 rounded-full bg-sunken py-1 pl-1 pr-3 text-[12px] font-semibold">
                {findCreator(target.captain) ? <Avatar handle={target.captain} size={24} /> : <Inbox className="ml-1 h-4 w-4" />}
                Meja {captainName(target)}
              </span>
            </div>
          )}

          {phase === "terkirim" && sentAt && <Terkirim card={sentAt} target={target} onDone={close} />}
        </div>
      )}
    </Sheet>
  );
}

const STEPS = [
  { id: "meja", label: "Di meja ketua", icon: Inbox },
  { id: "dibaca", label: "Dibaca", icon: Eye },
  { id: "diterima", label: "Diterima, kursimu siap", icon: Handshake },
] as const;

/** Perjalanan kartu setelah dikirim. Dipakai di sheet dan di halaman Crew. */
export function CardTrack({ card, captain, className }: { card: SentCard; captain: string; className?: string }) {
  const now = useTicker(true);
  const stage = now ? stageOf(card, now) : "meja";
  const idx = STEPS.findIndex((s) => s.id === stage);
  return (
    <div className={className}>
      <ol className="flex items-center gap-1" aria-label="Perjalanan kartu">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const done = i <= idx;
          return (
            <li key={s.id} className="flex flex-1 items-center gap-1">
              <motion.span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", done ? "bg-accent text-on-accent" : "bg-sunken text-faint")} animate={i === idx ? { scale: [1, 1.12, 1] } : { scale: 1 }} transition={{ duration: 0.6 }}>
                <Icon className="h-4 w-4" />
              </motion.span>
              {i < STEPS.length - 1 && <span className={cn("h-0.5 flex-1 rounded-full transition-colors duration-700", i < idx ? "bg-accent" : "bg-line")} />}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[13.5px] font-semibold" role="status">
        {stage === "meja" ? `Kartumu tergeletak di meja ${findCreator(captain)?.name.split(" ")[0] ?? captain}.` : stage === "dibaca" ? `${findCreator(captain)?.name.split(" ")[0] ?? captain} sedang membaca kartumu…` : "Diterima! Kursimu di meja bundar sudah siap."}
      </p>
      <p className="text-[11.5px] text-faint">Balasan ketua disimulasikan di showcase.</p>
    </div>
  );
}

function Terkirim({ card, target, onDone }: { card: SentCard; target: Target; onDone: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="py-2 text-center">
      <p className="font-display text-2xl">Kartumu terkirim.</p>
      <p className="mt-2 text-[14px] text-muted">{target.crewTitle} melihat {card.karya.length} karya sebagai buktimu. Kontakmu baru terbuka setelah diterima.</p>
      <CardTrack card={card} captain={target.captain} className="mt-5 text-left" />
      <Button className="mt-6" onClick={onDone}>Selesai</Button>
    </motion.div>
  );
}
