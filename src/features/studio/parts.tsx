"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui/primitives";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { formatCount } from "@/lib/core/labels";
import { STUDIO_ROOMS, type Peer, type RoomId, type ZoneId } from "@/lib/studio/protocol";
import { cn } from "@/lib/utils";
import { residentsAt, type Resident } from "./residents";
import { useStudio } from "./store";
import { myPeerId, sendWave } from "./useStudioRoom";

export const pad = (n: number) => String(n).padStart(2, "0");
export const formatLeft = (left: number) => `${pad(Math.floor(left / 60))}:${pad(left % 60)}`;

/** Jam bergerak pelan: cukup untuk status penghuni dan tidak merender ulang tiap detik. */
export function useSlowNow(ms = 20_000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const first = window.setTimeout(update, 0);
    const t = window.setInterval(update, ms);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [ms]);
  return now;
}

export interface Seat {
  id: string;
  name: string;
  handle: string;
  task: string;
  focus: boolean;
  live: boolean;
  me: boolean;
  zone: ZoneId;
}

function fromPeer(p: Peer, mine: string): Seat {
  return { id: p.id, name: p.id === mine ? "Kamu" : p.name, handle: p.id === mine ? DEMO_HANDLE : p.name, task: p.task, focus: p.status === "fokus", live: true, me: p.id === mine, zone: p.zone ?? "kerja" };
}
const fromResident = (r: Resident): Seat => ({ id: r.id, name: r.name, handle: r.handle, task: r.task, focus: r.status === "fokus", live: false, me: false, zone: r.zone });

/** Semua yang duduk di ruang: orang sungguhan lebih dulu, lalu penghuni contoh. */
export function useSeats(room: RoomId, now: number | null) {
  const peers = useStudio((s) => s.peers);
  return useMemo(() => {
    const mine = typeof window === "undefined" ? "" : myPeerId();
    const real = peers.map((p) => fromPeer(p, mine)).sort((a, b) => Number(b.me) - Number(a.me));
    return [...real, ...(now == null ? [] : residentsAt(room, now).map(fromResident))];
  }, [peers, room, now]);
}

/** Jumlah orang: basis ruang + yang benar-benar tersambung. */
export function usePresenceCount(room: RoomId) {
  const live = useStudio((s) => s.peers.length);
  const base = STUDIO_ROOMS.find((r) => r.id === room)?.base ?? 0;
  return { total: base + live, live, label: formatCount(base + live) };
}

/** Ketika ada event sapaan untuk seseorang, kursinya memunculkan lambaian sebentar. */
function useWaveFlash(seatId: string) {
  const event = useStudio((s) => s.events.findLast((e) => e.kind === "sapa" && e.to === seatId));
  const [flash, setFlash] = useState<number | null>(null);
  useEffect(() => {
    if (!event || Date.now() + useStudio.getState().serverOffset - event.at > 15_000) return;
    const start = window.setTimeout(() => setFlash(event.seq), 0);
    const end = window.setTimeout(() => setFlash(null), 2200);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, [event]);
  return flash;
}

export const WaveFlash = memo(function WaveFlash({ seatId }: { seatId: string }) {
  const flash = useWaveFlash(seatId);
  if (flash == null) return null;
  return <span key={flash} aria-hidden className="studio-wave absolute -top-4 left-1/2 text-[20px]">👋</span>;
});

/** quiet: di perpustakaan sapaan menjadi anggukan tanpa suara. */
export const Desk = memo(function Desk({ seat, quiet }: { seat: Seat; quiet?: boolean }) {
  const [sent, setSent] = useState(false);
  const canWave = seat.live && !seat.me;
  useEffect(() => {
    if (!sent) return;
    const t = window.setTimeout(() => setSent(false), 2600);
    return () => window.clearTimeout(t);
  }, [sent]);
  return (
    <li className={cn("group relative flex items-center gap-3 rounded-2xl border p-3.5 transition-colors duration-700", seat.me ? "border-lavender/40 bg-lavender/10" : seat.focus ? "border-[#f2c46d]/15 bg-[#f2c46d]/[0.04]" : "border-white/8 bg-white/[0.03]")}>
      <span className="relative">
        <Avatar handle={seat.handle} size={36} />
        <span className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-night transition-colors duration-700", seat.focus ? "bg-[#f2c46d] shadow-[0_0_10px_#f2c46d]" : "bg-white/30")} />
        <WaveFlash seatId={seat.id} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13.5px] font-semibold">
          <span className="truncate">{seat.name}</span>
          {seat.live && !seat.me && <span className="shrink-0 rounded-full bg-[#5fd3a2]/15 px-1.5 text-[10px] font-semibold text-[#5fd3a2]">langsung</span>}
        </span>
        <span className="block truncate text-[12px] text-white/50">{seat.focus ? seat.task || "sedang fokus" : "istirahat"}</span>
      </span>
      {canWave && (
        <button
          type="button"
          onClick={() => {
            sendWave(seat.id);
            setSent(true);
          }}
          aria-label={quiet ? `Angguk ke ${seat.name}` : `Sapa ${seat.name}`}
          className="h-8 shrink-0 rounded-full bg-white/10 px-2.5 text-[12px] font-semibold text-white/80 transition-colors hover:bg-white/20"
        >
          {quiet ? (sent ? "Terangguk" : "Angguk 🙂") : sent ? "Tersapa" : "Sapa 👋"}
        </button>
      )}
    </li>
  );
});

/** Cincin progres: hanya offset yang berubah, satu kali per detik. */
export function TimerRing({ progress, tone, className }: { progress: number; tone: "fokus" | "istirahat"; className?: string }) {
  const c = 2 * Math.PI * 92;
  return (
    <svg viewBox="0 0 200 200" className={cn("-rotate-90", className)} aria-hidden>
      <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
      <circle cx="100" cy="100" r="92" fill="none" stroke={tone === "fokus" ? "#c9b8ff" : "#5fd3a2"} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} style={{ transition: "stroke-dashoffset 1s linear, stroke 1s" }} />
    </svg>
  );
}

export function phaseLabel(status: string, phase: string, mode: string) {
  if (mode === "bersama") return phase === "fokus" ? "fokus bersama" : "istirahat bersama";
  if (status === "jeda") return "jeda";
  if (status === "siap") return "siap";
  return phase === "fokus" ? "fokus" : "istirahat";
}
