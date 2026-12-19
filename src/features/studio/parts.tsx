"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { formatCount } from "@/lib/core/labels";
import { isRumahRoom, isTempatId, TEMPAT, type Peer, type Peran, type RoomId, type ZoneId } from "@/lib/studio/protocol";
import { cn } from "@/lib/utils";
import { residentsAt, type Resident } from "./residents";
import { useStudio } from "./store";
import { myPeerId } from "./useStudioRoom";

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
  /** sedang istirahat (bukan sekadar belum mulai) */
  rehat: boolean;
  live: boolean;
  me: boolean;
  zone: ZoneId;
  peran?: Peran;
}

function fromPeer(p: Peer, mine: string, myHandle: string): Seat {
  const me = p.id === mine;
  return { id: p.id, name: me ? "Kamu" : p.name, handle: p.handle ?? (me ? myHandle : p.name), task: p.task, focus: p.status === "fokus", rehat: p.status === "istirahat", live: true, me, zone: p.zone ?? "umum", peran: p.peran };
}
const fromResident = (r: Resident): Seat => ({ id: r.id, name: r.name, handle: r.handle, task: r.task, focus: r.status === "fokus", rehat: r.status === "istirahat", live: false, me: false, zone: "umum" });

/** Semua yang duduk di ruang: orang sungguhan lebih dulu, lalu pengunjung tetap (hanya di tempat umum). */
export function useSeats(room: RoomId, now: number | null) {
  const peers = useStudio((s) => s.peers);
  const myHandle = useStudio((s) => s.sesiRumah?.aku.handle) ?? DEMO_HANDLE;
  return useMemo(() => {
    const mine = typeof window === "undefined" ? "" : myPeerId();
    // Di rumah, satu akun di dua perangkat tetap satu orang (perangkat ini didahulukan).
    const seen = new Set<string>();
    const real = peers
      .map((p) => fromPeer(p, mine, myHandle))
      .sort((a, b) => Number(b.me) - Number(a.me))
      .filter((s) => {
        if (!isRumahRoom(room) || !s.handle) return true;
        if (seen.has(s.handle)) return false;
        seen.add(s.handle);
        return true;
      })
      .map((s) => (isRumahRoom(room) && s.handle === myHandle ? { ...s, me: true, name: "Kamu" } : s));
    return [...real, ...(now == null || !isTempatId(room) ? [] : residentsAt(room, now).map(fromResident))];
  }, [peers, room, now, myHandle]);
}

/** Jumlah orang: basis tempat + yang benar-benar tersambung. Rumah hanya menghitung yang ada. */
export function usePresenceCount(room: RoomId) {
  const live = useStudio((s) => s.peers.length);
  const base = isTempatId(room) ? (TEMPAT.find((r) => r.id === room)?.base ?? 0) : 0;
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

export const WaveFlash = memo(function WaveFlash({ seatId, quiet }: { seatId: string; quiet?: boolean }) {
  const flash = useWaveFlash(seatId);
  if (flash == null) return null;
  return (
    <span key={flash} aria-hidden className="studio-wave absolute -top-5 left-1/2 text-[20px]">
      {quiet ? "🙂" : "👋"}
    </span>
  );
});

/** Cincin progres: hanya offset yang berubah, satu kali per detik. Warnanya mengikuti suasana tempat. */
export function TimerRing({ progress, tone, className }: { progress: number; tone: "fokus" | "istirahat"; className?: string }) {
  const c = 2 * Math.PI * 92;
  return (
    <svg viewBox="0 0 200 200" className={cn("-rotate-90", className)} aria-hidden>
      <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
      <circle cx="100" cy="100" r="92" fill="none" stroke={tone === "fokus" ? "var(--sh-accent, #c9b8ff)" : "#5fd3a2"} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} style={{ transition: "stroke-dashoffset 1s linear, stroke 1s" }} />
    </svg>
  );
}

export function phaseLabel(status: string, phase: string, mode: string) {
  if (status === "jeda") return "dijeda";
  if (status === "siap") return mode === "rumah" ? "menunggu dimulai" : "siap";
  if (mode === "tempat") return phase === "fokus" ? "fokus bersama" : "istirahat bersama";
  return phase === "fokus" ? "fokus" : "istirahat";
}
