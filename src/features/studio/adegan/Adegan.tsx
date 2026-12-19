"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/primitives";
import { isRumahRoom, type RoomId } from "@/lib/studio/protocol";
import { cn, hashString } from "@/lib/utils";
import { useSeats, useSlowNow, WaveFlash, type Seat } from "../parts";
import { useStudio } from "../store";
import { useSuasana } from "../suasana/Panggung";
import { sendWave } from "../useStudioRoom";
import { H, KURSI_KAFE, KURSI_KERETA, KURSI_PERPUS, KURSI_RUMAH, KURSI_TAMAN, langit, LatarKafe, LatarKereta, LatarPerpus, LatarRumah, LatarTaman, W, type Kursi } from "./latar";

/**
 * Adegan tempat: latar SVG + avatar semua yang hadir di kursinya. Di tempat
 * umum, klik orang yang tersambung untuk mengangguk (tanpa kata). Di rumah,
 * yang fokus duduk di mejanya (belajar/kerja) dan yang istirahat pindah ke sofa.
 */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(800);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

interface Placed {
  seat: Seat;
  at: Kursi;
}

/** Dudukkan semua orang: kamu lebih dulu, lalu orang lain di kursi pilihan hash id-nya. Stabil saat orang datang/pergi. */
function dudukkan(seats: Seat[], kursi: Kursi[], rumah: boolean): { placed: Placed[]; lebih: number } {
  const used = new Set<number>();
  const placed: Placed[] = [];
  let lebih = 0;
  const poolOf = (s: Seat) => (rumah ? kursi.map((k, i) => [k, i] as const).filter(([k]) => k.area === (s.rehat ? "sofa" : s.zone === "kerja" ? "kerja" : "belajar")) : kursi.map((k, i) => [k, i] as const));
  for (const s of seats) {
    const pool = poolOf(s);
    const start = s.me ? Math.floor(pool.length / 2) : hashString(s.id) % Math.max(1, pool.length);
    let ok = false;
    for (let k = 0; k < pool.length; k++) {
      const [at, i] = pool[(start + k) % pool.length];
      if (used.has(i)) continue;
      used.add(i);
      placed.push({ seat: s, at });
      ok = true;
      break;
    }
    if (!ok) lebih++;
  }
  return { placed, lebih };
}

const Orang = memo(function Orang({ seat, at, size, quiet, accent }: { seat: Seat; at: Kursi; size: number; quiet: boolean; accent: string }) {
  const canWave = seat.live && !seat.me;
  // tugas selalu terlihat, statusnya menyusul (orang yang istirahat tetap punya tugas yang ditinggalkannya)
  const label = `${seat.name}${seat.task ? `: ${seat.task}` : ""}${seat.rehat ? " · istirahat" : seat.focus ? " · fokus" : ""}`;
  const Tag = canWave ? "button" : "div";
  return (
    <Tag
      {...(canWave ? { type: "button" as const, onClick: () => sendWave(seat.id), "aria-label": quiet ? `Angguk ke ${seat.name}` : `Sapa ${seat.name}` } : { role: "img", "aria-label": label })}
      title={label}
      className={cn("sh-orang group absolute flex -translate-x-1/2 -translate-y-[85%] flex-col items-center", canWave && "cursor-pointer")}
      style={{ left: `${(at.x / W) * 100}%`, top: `${(at.y / H) * 100}%`, opacity: seat.focus || seat.me ? 1 : 0.8 }}
    >
      <span className="relative rounded-full transition-[box-shadow] duration-700" style={{ boxShadow: seat.me ? `0 0 0 2.5px ${accent}, 0 0 18px ${accent}aa` : seat.focus ? `0 0 0 2px ${accent}99, 0 0 12px ${accent}55` : "0 0 0 2px rgb(255 255 255 / 0.25)" }}>
        <Avatar handle={seat.handle} size={size} />
        {seat.live && !seat.me && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-black/60 bg-[#5fd3a2]" />}
        {seat.rehat && <span className="absolute -bottom-1 -right-2 text-[11px]" aria-hidden>☕</span>}
        <WaveFlash seatId={seat.id} quiet={quiet} />
      </span>
      <span className={cn("mt-1 max-w-[110px] truncate rounded-full bg-black/55 px-1.5 text-[10px] font-semibold leading-[16px] text-white/90 backdrop-blur", !seat.me && "opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100")}>{seat.name}</span>
    </Tag>
  );
});

export function Adegan({ room, className }: { room: RoomId; className?: string }) {
  const s = useSuasana();
  const now = useSlowNow(30_000);
  const seats = useSeats(room, now);
  const phase = useStudio((st) => st.phase);
  const status = useStudio((st) => st.status);
  const zone = useStudio((st) => st.zone);
  const [ref, width] = useWidth<HTMLDivElement>();
  const hour = now == null ? 12 : new Date(now).getHours();
  const rumah = isRumahRoom(room);
  const fokus = phase === "fokus" && status === "jalan";
  const kursi = rumah ? KURSI_RUMAH : s.id === "kafe" ? KURSI_KAFE : s.id === "taman" ? KURSI_TAMAN : s.id === "kereta" ? KURSI_KERETA : KURSI_PERPUS;
  const { placed, lebih } = useMemo(() => dudukkan(seats, kursi, rumah), [seats, kursi, rumah]);
  const size = Math.round(Math.max(22, Math.min(44, width * 0.042)));
  const props = { s, hour, fokus, meja: zone === "kerja" ? ("kerja" as const) : ("belajar" as const) };
  const fokusN = seats.filter((x) => x.focus).length;
  return (
    <div ref={ref} className={cn("relative aspect-[1000/560] w-full overflow-hidden rounded-[18px] border border-white/10 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)]", className)} role="group" aria-label={`Denah ${rumah ? "rumah" : s.nama}: ${seats.length} orang, ${fokusN} sedang fokus`}>
      {rumah ? <LatarRumah {...props} /> : s.id === "kafe" ? <LatarKafe {...props} /> : s.id === "taman" ? <LatarTaman {...props} /> : s.id === "kereta" ? <LatarKereta {...props} /> : <LatarPerpus {...props} />}
      {langit(hour).malam && !rumah && s.id !== "kereta" && <span aria-hidden className="pointer-events-none absolute inset-0 bg-[#060818]/25" />}
      {placed.map(({ seat, at }) => (
        <Orang key={seat.id} seat={seat} at={at} size={size} quiet={!rumah} accent={s.accent} />
      ))}
      {lebih > 0 && <span className="absolute bottom-2 right-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white/80 backdrop-blur">+{lebih} lainnya di sudut</span>}
    </div>
  );
}
