"use client";

import { AnimatePresence, motion } from "motion/react";
import { Avatar } from "@/components/ui/primitives";
import { SYMBOL_BOTTOM, SYMBOL_TOP } from "@/components/brand/Brand";
import { findCreator } from "@/lib/data/creators";
import type { Crew, RoleSlot } from "@/lib/core/types";
import { cn } from "@/lib/utils";

export interface Seat {
  role: RoleSlot;
  /** siapa yang duduk (seed atau baru diterima) */
  occupant?: string;
  /** jumlah kartu yang menunggu di depan kursi ini */
  cards: number;
  /** kursi ini baru saja terisi: mainkan sambutan */
  fresh?: boolean;
}

/**
 * Meja bundar Crew: tiap slot peran adalah kursi. Kursi ketua di puncak
 * berbendera; kursi kosong berdenyut; kartu kreator yang masuk tergeletak di
 * meja di depan kursi yang dituju.
 */
export function MejaBundar({ crew, seats, onSeat, hue = 262, className, compact }: { crew: Pick<Crew, "title" | "owner">; seats: Seat[]; onSeat?: (r: RoleSlot) => void; hue?: number; className?: string; compact?: boolean }) {
  const n = seats.length;
  // ketua selalu di kursi paling atas
  const ordered = [...seats].sort((a, b) => Number(b.occupant === crew.owner) - Number(a.occupant === crew.owner));
  const filled = seats.filter((s) => s.occupant).length;
  return (
    <div className={cn("relative aspect-[4/3] w-full select-none", className)}>
      <svg viewBox="0 0 400 300" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <radialGradient id="meja-top" cx="0.45" cy="0.35">
            <stop offset="0" stopColor="#c99a62" />
            <stop offset="1" stopColor="#8a6443" />
          </radialGradient>
        </defs>
        <ellipse cx={200} cy={186} rx={150} ry={74} fill="#000" opacity={0.12} />
        <ellipse cx={200} cy={170} rx={140} ry={70} fill="#6e4b2e" />
        <ellipse cx={200} cy={162} rx={140} ry={70} fill="url(#meja-top)" />
        <ellipse cx={200} cy={162} rx={118} ry={56} fill="none" stroke="#fff" strokeOpacity={0.12} strokeWidth={2} />
        <g transform="translate(176 138) scale(0.48)" opacity={0.22} fill="#fff">
          <path d={SYMBOL_TOP} />
          <path d={SYMBOL_BOTTOM} opacity="0.6" />
        </g>
        {/* progres kursi di tepi meja */}
        <ellipse cx={200} cy={162} rx={140} ry={70} fill="none" stroke={`hsl(${hue} 80% 70%)`} strokeWidth={4} strokeLinecap="round" pathLength={1} strokeDasharray={`${filled / Math.max(1, n)} 1`} transform="rotate(-90 200 162)" style={{ transformBox: "fill-box", transformOrigin: "center", transition: "stroke-dasharray 0.9s cubic-bezier(.3,0,0,1)" }} />
      </svg>

      {!compact && (
        <div className="pointer-events-none absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 text-center">
          <p className="tabular font-display text-[clamp(1.1rem,4vw,1.6rem)] leading-none text-white drop-shadow">{filled}/{n}</p>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/75">kursi terisi</p>
        </div>
      )}

      {ordered.map((s, i) => {
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
        const x = 50 + Math.cos(a) * 41;
        const y = 54 + Math.sin(a) * 37;
        // kartu tergeletak di meja, sedikit ke arah tengah dari kursi
        const cx = 50 + Math.cos(a) * 22;
        const cy = 54 + Math.sin(a) * 17;
        const captain = s.occupant === crew.owner;
        const name = s.occupant ? findCreator(s.occupant)?.name.split(" ")[0] ?? s.occupant : null;
        return (
          <div key={s.role.id}>
            <AnimatePresence>
              {s.cards > 0 &&
                Array.from({ length: Math.min(3, s.cards) }, (_, k) => (
                  <motion.span
                    key={k}
                    aria-hidden
                    className="absolute h-[13%] w-[7%] rounded-[3px] border border-white/80 shadow-md"
                    style={{ left: `${cx}%`, top: `${cy}%`, background: `linear-gradient(160deg, hsl(${hue} 80% 92%), #fff)` }}
                    initial={{ opacity: 0, y: -40, x: "-50%", rotate: -30, scale: 1.4 }}
                    animate={{ opacity: 1, y: "-50%", x: `calc(-50% + ${k * 4}px)`, rotate: (k - 1) * 9 + (i % 2 ? 6 : -6), scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ type: "spring", stiffness: 220, damping: 20, delay: k * 0.08 }}
                  />
                ))}
            </AnimatePresence>
            <button
              type="button"
              disabled={!onSeat || !!s.occupant}
              onClick={() => onSeat?.(s.role)}
              aria-label={s.occupant ? `${s.role.title}: diisi ${name}` : `Kursi kosong: ${s.role.title}${s.cards ? `, ${s.cards} kartu menunggu` : ""}`}
              className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center disabled:cursor-default"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <span className="relative">
                {captain && <span aria-hidden className="absolute -top-4 left-1/2 -translate-x-1/2 text-[14px]">⚑</span>}
                <AnimatePresence mode="popLayout">
                  {s.occupant ? (
                    <motion.span key={s.occupant} className="relative block" initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 16 }}>
                      <Avatar handle={s.occupant} size={compact ? 34 : 44} className={cn("ring-[3px]", captain ? "ring-[#f2c46d]" : "ring-white")} />
                      {s.fresh && (
                        <>
                          <motion.span aria-hidden className="absolute inset-0 rounded-full border-2 border-success" initial={{ scale: 1, opacity: 1 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 1.1, repeat: 2 }} />
                          <motion.span aria-hidden className="absolute -right-2 -top-2 rounded-full bg-success px-1.5 text-[10px] font-bold text-white" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 }}>
                            baru
                          </motion.span>
                        </>
                      )}
                    </motion.span>
                  ) : (
                    <motion.span
                      key="kosong"
                      className={cn("flex items-center justify-center rounded-full border-2 border-dashed bg-surface/80 font-semibold text-accent transition-colors group-enabled:group-hover:bg-tint", compact ? "h-[34px] w-[34px] text-[15px]" : "h-11 w-11 text-[18px]")}
                      style={{ borderColor: `hsl(${hue} 70% 62%)` }}
                      animate={{ scale: [1, 1.06, 1] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                    >
                      +
                    </motion.span>
                  )}
                </AnimatePresence>
                {s.cards > 0 && !s.occupant && <span className="tabular absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-bold text-on-accent">{s.cards}</span>}
              </span>
              {!compact && (
                <span className={cn("mt-1 max-w-[110px] truncate rounded-full px-2 py-0.5 text-[11px] font-semibold", s.occupant ? "bg-surface/90 text-ink" : "bg-tint text-accent-soft-fg")}>
                  {s.occupant ? name : s.role.title}
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** Kursi dari data Crew + keputusan ketua (untuk Crew milik sendiri). */
export function seatsOf(crew: Crew, accepted: Record<string, string> = {}, cardsByRole: Record<string, number> = {}, fresh?: string): Seat[] {
  return crew.roles.map((r) => ({ role: r, occupant: r.filledBy ?? accepted[r.id], cards: r.filledBy || accepted[r.id] ? 0 : cardsByRole[r.id] ?? 0, fresh: !!fresh && accepted[r.id] === fresh }));
}
