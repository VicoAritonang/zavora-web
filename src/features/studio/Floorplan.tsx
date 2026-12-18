"use client";

import { AnimatePresence, motion } from "motion/react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/primitives";
import type { ZoneId } from "@/lib/studio/protocol";
import { cn } from "@/lib/utils";
import { useSeats, useSlowNow, WaveFlash, type Seat } from "./parts";
import { useStudio } from "./store";
import { useAmbient } from "./useAmbient";
import { myPeerId, sendWave } from "./useStudioRoom";
import { DESKS, MAP_H, MAP_W, placeSeats, skyAt, TABLES, ZONE, ZONES, type Pt } from "./zones";
import { useMyHandle } from "@/lib/stores/session";

/**
 * Denah Studio: satu lantai yang hidup. Kamu adalah avatar yang berjalan
 * antar-zona; lampu meja menyala untuk yang sedang fokus; jendela mengikuti
 * langit di jam lokalmu (dan basah bila suara hujan dinyalakan); saat kamu
 * fokus, zona lain meredup.
 */

const pct = (p: Pt) => ({ left: `${(p.x / MAP_W) * 100}%`, top: `${(p.y / MAP_H) * 100}%` });

/** Fokus = timer berjalan di fase fokus, sendiri atau bersama. */
export function useFocusing() {
  return useStudio((s) => (s.mode === "bersama" || s.status === "jalan") && s.phase === "fokus");
}
export function useOnBreak() {
  return useStudio((s) => (s.mode === "bersama" || s.status === "jalan") && s.phase === "istirahat");
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const LINES: Record<string, string[]> = {
  "meja-kritik": ["Kontrasnya naikin dikit?", "Komposisinya udah enak", "Mata langsung ke payungnya", "Coba crop lebih rapat"],
  "meja-harga": ["DP 50% itu wajar kok", "Revisi maks 2x ya", "Jangan lupa lisensi", "Tulis di kontrak!"],
  "meja-trend": ["Hujan dari sudut kucing?", "Gerimis di atap seng 🎧", "Kolab musik + ilustrasi?", "Banjir depan rumah 😅"],
  pantry: ["Kopi kedua hari ini ☕", "Leher pegal juga ya", "Abis ini lanjut bab 3", "Minum air dulu 💧", "Hujan di luar?"],
};

function nearestTable(p: Pt) {
  let best = TABLES[0];
  let d = Infinity;
  for (const t of TABLES) {
    const dd = (t.x - p.x) ** 2 + (t.y - p.y) ** 2;
    if (dd < d) {
      d = dd;
      best = t;
    }
  }
  return best;
}

/**
 * Gelembung obrolan di atas kepala: obrolan sungguhan dari orang yang
 * tersambung, ditambah celetukan penghuni contoh di meja diskusi dan dapur.
 */
function useBubbles(placed: { seat: Seat; at: Pt }[]) {
  const events = useStudio((s) => s.events);
  const [bubbles, setBubbles] = useState<Record<string, { text: string; key: number }>>({});
  const seen = useRef(0);
  const placedRef = useRef(placed);
  useEffect(() => {
    placedRef.current = placed;
  }, [placed]);

  const show = useCallback((id: string, text: string) => {
    const key = Date.now() + Math.random();
    setBubbles((b) => ({ ...b, [id]: { text, key } }));
    window.setTimeout(() => setBubbles((b) => (b[id]?.key === key ? Object.fromEntries(Object.entries(b).filter(([k]) => k !== id)) : b)), 5200);
  }, []);

  useEffect(() => {
    const fresh = events.filter((e) => e.kind === "obrol" && e.seq > seen.current);
    if (!events.length) return;
    seen.current = Math.max(seen.current, ...events.map((e) => e.seq));
    const t = window.setTimeout(() => {
      for (const e of fresh.slice(-4)) if (e.text) show(e.from, e.text);
    }, 0);
    return () => window.clearTimeout(t);
  }, [events, show]);

  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.hidden) return;
      const talkers = placedRef.current.filter((p) => !p.seat.live && (p.seat.zone === "diskusi" || p.seat.zone === "pantry"));
      if (!talkers.length) return;
      const p = talkers[Math.floor(Math.random() * talkers.length)];
      const lines = LINES[p.seat.zone === "pantry" ? "pantry" : nearestTable(p.at).id];
      show(p.seat.id, lines[Math.floor(Math.random() * lines.length)]);
    }, 4200);
    return () => window.clearInterval(t);
  }, [show]);

  return bubbles;
}

export function Floorplan() {
  const room = useStudio((s) => s.room);
  const zone = useStudio((s) => s.zone);
  const spot = useStudio((s) => s.spot);
  const task = useStudio((s) => s.task);
  const setZone = useStudio((s) => s.setZone);
  const focusing = useFocusing();
  const onBreak = useOnBreak();
  const now = useSlowNow();
  const seats = useSeats(room, now);
  const myself = useMyHandle();
  const { kind } = useAmbient();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [myId, setMyId] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setMyId(myPeerId()), 0);
    return () => window.clearTimeout(t);
  }, []);

  const me: Seat = useMemo(() => ({ id: myId || "me", name: "Kamu", handle: myself, task, focus: focusing, live: true, me: true, zone }), [myId, myself, task, focusing, zone]);
  const { placed, overflow } = useMemo(() => placeSeats(seats, { zone, spot, seat: me }), [seats, zone, spot, me]);
  const bubbles = useBubbles(placed);
  const hour = now == null ? 12 : new Date(now).getHours();
  const minute = now == null ? 0 : new Date(now).getMinutes();
  const lit = useMemo(() => placed.filter((p) => p.seat.zone === "kerja" && p.seat.focus).map((p) => DESKS.findIndex((d) => d.x === p.at.x && d.y === p.at.y)), [placed]);
  const av = Math.round(Math.max(18, Math.min(32, width * 0.031)));

  const nudge = onBreak && (zone === "kerja" || zone === "perpustakaan")
    ? { text: "Waktunya istirahat. Regangkan badan di dapur?", to: "pantry" as ZoneId, cta: "Ke dapur" }
    : focusing && (zone === "pantry" || zone === "diskusi")
      ? { text: "Fokus sudah dimulai.", to: "kerja" as ZoneId, cta: "Kembali ke meja" }
      : null;

  return (
    <div className="relative">
      <div ref={ref} className="relative aspect-[1000/640] w-full select-none overflow-hidden rounded-[1.4rem] border border-white/10 bg-[#0b0817] shadow-[0_40px_100px_-40px_rgba(107,53,255,0.55)]">
        <FloorSvg hour={hour} minute={minute} rain={kind === "hujan"} lit={lit} focusing={focusing} zone={zone} meetingBusy={placed.some((p) => p.seat.zone === "meeting")} />

        {/* Area zona yang bisa diklik: berjalan ke sana. */}
        {ZONES.map((z) => (
          <button
            key={z.id}
            type="button"
            onClick={() => setZone(z.id)}
            aria-label={`Pindah ke ${z.name}`}
            aria-pressed={zone === z.id}
            className={cn("absolute rounded-[0.9rem] outline-none transition-[background-color,box-shadow] duration-300 focus-visible:ring-2 focus-visible:ring-lavender", zone === z.id ? "cursor-default" : "hover:bg-white/[0.035]")}
            style={{ left: `${(z.rect.x / MAP_W) * 100}%`, top: `${(z.rect.y / MAP_H) * 100}%`, width: `${(z.rect.w / MAP_W) * 100}%`, height: `${(z.rect.h / MAP_H) * 100}%` }}
          />
        ))}
        {TABLES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setZone("diskusi", t.id)}
            title={t.topic}
            aria-label={`Duduk di meja diskusi: ${t.topic}`}
            className={cn("absolute -translate-x-1/2 -translate-y-1/2 rounded-full outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-lavender", spot === t.id && zone === "diskusi" ? "shadow-[0_0_0_2px_rgba(255,154,176,0.6)]" : "hover:shadow-[0_0_0_2px_rgba(255,255,255,0.18)]")}
            style={{ ...pct(t), width: `${(64 / MAP_W) * 100}%`, height: `${(64 / MAP_H) * 100}%` }}
          />
        ))}

        {now != null &&
          placed.map((p) => <Person key={p.seat.id} seat={p.seat} at={p.at} size={p.seat.me ? av + 4 : av} bubble={bubbles[p.seat.id]} dim={focusing && p.seat.zone !== zone} />)}

        {(Object.entries(overflow) as [ZoneId, number][]).map(([z, n]) => (
          <span key={z} className="tabular pointer-events-none absolute rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/70 backdrop-blur" style={{ left: `${((ZONE[z].rect.x + ZONE[z].rect.w - 50) / MAP_W) * 100}%`, top: `${((ZONE[z].rect.y + ZONE[z].rect.h - 26) / MAP_H) * 100}%` }}>
            +{n}
          </span>
        ))}

        <AnimatePresence>
          {nudge && (
            <motion.div key={nudge.to} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="absolute left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-[#0f0b1e]/90 py-1 pl-3.5 pr-1 text-[12px] text-white/80 shadow-lg backdrop-blur">
              {nudge.text}
              <button type="button" onClick={() => setZone(nudge.to)} className="h-7 rounded-full bg-lavender px-3 text-[12px] font-semibold text-night">
                {nudge.cta}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Satu orang di denah. Pindah kursi = berjalan, bukan teleport. */
const Person = memo(function Person({ seat, at, size, bubble, dim }: { seat: Seat; at: Pt; size: number; bubble?: { text: string; key: number }; dim: boolean }) {
  const [walking, setWalking] = useState(false);
  const [hover, setHover] = useState(false);
  const canWave = seat.live && !seat.me;
  const label = seat.me ? "Kamu" : `${seat.name}: ${seat.focus ? seat.task || "sedang fokus" : "istirahat"}`;
  const Tag = canWave ? motion.button : motion.div;
  return (
    <Tag
      {...(canWave ? { type: "button" as const, onClick: () => sendWave(seat.id), "aria-label": `Sapa ${seat.name} di denah` } : { "aria-hidden": true })}
      title={label}
      className={cn("absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700", seat.me && "z-20", dim && "opacity-40")}
      initial={false}
      animate={pct(at)}
      transition={{ duration: 1.25, ease: [0.45, 0, 0.25, 1] }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      onAnimationStart={() => setWalking(true)}
      onAnimationComplete={() => setWalking(false)}
    >
      <span className={cn("relative block", walking && "motion-safe:animate-[walk-bob_0.32s_ease-in-out_infinite]")}>
        <span className={cn("block rounded-full transition-shadow duration-700", seat.me ? "ring-2 ring-lavender ring-offset-2 ring-offset-[#0b0817]" : seat.focus ? "shadow-[0_0_0_2px_rgba(242,196,109,0.75),0_0_16px_rgba(242,196,109,0.45)]" : "shadow-[0_0_0_2px_rgba(255,255,255,0.18)]")}>
          <Avatar handle={seat.handle} size={size} />
        </span>
        {seat.live && !seat.me && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0b0817] bg-[#5fd3a2]" />}
        <WaveFlash seatId={seat.id} />
        {seat.me && <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 rounded-full bg-lavender px-1.5 text-[9.5px] font-bold leading-[1.5] text-night">Kamu</span>}
        {hover && !bubble && (
          <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/80 px-2 py-1 text-[11px] font-medium text-white">
            {label}
            {canWave && <span className="text-lavender"> · klik untuk sapa</span>}
          </span>
        )}
      </span>
      <AnimatePresence>
        {bubble && (
          <motion.span
            key={bubble.key}
            initial={{ opacity: 0, y: 6, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            className="pointer-events-none absolute bottom-full left-1/2 mb-2 max-w-[150px] -translate-x-1/2 truncate whitespace-nowrap rounded-md rounded-bl-sm bg-white px-2.5 py-1 text-[11px] font-medium text-night shadow-lg"
          >
            {bubble.text}
          </motion.span>
        )}
      </AnimatePresence>
    </Tag>
  );
});

const SPINES = (() => {
  let s = 3;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const colors = ["#c9b8ff", "#ffb38a", "#7bd8b4", "#f2c46d", "#ff9ab0", "#9bb4ff", "#e9e6f5"];
  const out: { x: number; w: number; h: number; c: string; y: number }[] = [];
  for (const [y0, y1] of [
    [34, 52],
    [56, 74],
  ]) {
    let x = 544;
    while (x < 954) {
      const w = 4 + r() * 5;
      const h = (y1 - y0) * (0.7 + r() * 0.3);
      out.push({ x, w, h, y: y1 - h, c: colors[Math.floor(r() * colors.length)] });
      x += w + 1.2 + (r() < 0.08 ? 10 : 0);
    }
    void y0;
  }
  return out;
})();

const WINDOWS = [
  ...[70, 170, 270, 370].map((x) => ({ x, y: 24, w: 80 })),
  ...[560, 660, 760, 860].map((x) => ({ x, y: 24, w: 80 })),
];

/** Bagian denah yang tidak bergerak; digambar ulang hanya saat jam/hujan/lampu berubah. */
const FloorSvg = memo(function FloorSvg({ hour, minute, rain, lit, focusing, zone, meetingBusy }: { hour: number; minute: number; rain: boolean; lit: number[]; focusing: boolean; zone: ZoneId; meetingBusy: boolean }) {
  const sky = skyAt(hour);
  const kerja = ZONE.kerja.rect;
  return (
    <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="fp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="1" stopColor={sky.bottom} />
        </linearGradient>
        <pattern id="fp-wood" width="60" height="20" patternUnits="userSpaceOnUse">
          <rect width="60" height="20" fill="#18122b" />
          <path d="M0 19.5H60M30 0V20" stroke="#ffffff" strokeOpacity=".035" />
        </pattern>
        <pattern id="fp-tile" width="28" height="28" patternUnits="userSpaceOnUse">
          <rect width="28" height="28" fill="#1a1430" />
          <rect width="14" height="14" fill="#1e1736" />
          <rect x="14" y="14" width="14" height="14" fill="#1e1736" />
        </pattern>
        <radialGradient id="fp-lamp">
          <stop offset="0" stopColor="#f2c46d" stopOpacity=".55" />
          <stop offset="1" stopColor="#f2c46d" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="fp-green">
          <stop offset="0" stopColor="#7bd8b4" stopOpacity=".4" />
          <stop offset="1" stopColor="#7bd8b4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fp-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6d6" stopOpacity=".09" />
          <stop offset="1" stopColor="#fff6d6" stopOpacity="0" />
        </linearGradient>
        <clipPath id="fp-windows">
          {WINDOWS.map((w) => (
            <rect key={w.x} x={w.x} y={w.y} width={w.w} height={14} rx={3} />
          ))}
        </clipPath>
      </defs>

      {/* Lantai tiap zona */}
      <rect x={kerja.x} y={kerja.y} width={kerja.w} height={kerja.h} rx={14} fill="url(#fp-wood)" />
      <rect {...rectOf("perpustakaan")} rx={14} fill="#150f25" />
      <rect x={590} y={110} width={340} height={140} rx={10} fill="#2a1f4a" opacity=".35" />
      <rect {...rectOf("diskusi")} rx={14} fill="#191127" />
      <rect {...rectOf("meeting")} rx={14} fill="#0f1420" />
      <rect {...rectOf("pantry")} rx={14} fill="url(#fp-tile)" />

      {/* Jendela: langit jam lokal, hujan bila suara hujan menyala */}
      {WINDOWS.map((w) => (
        <rect key={w.x} x={w.x} y={w.y} width={w.w} height={14} rx={3} fill="url(#fp-sky)" stroke="#3a3160" strokeWidth="1.5" />
      ))}
      {sky.night && WINDOWS.map((w, i) => <circle key={w.x} cx={w.x + 14 + ((i * 23) % 50)} cy={w.y + 5 + (i % 3) * 2} r=".9" fill="#fff" opacity=".8" />)}
      {rain && (
        <g clipPath="url(#fp-windows)" className="studio-rain">
          {Array.from({ length: 48 }, (_, i) => (
            <line key={i} x1={60 + i * 19} y1={18} x2={56 + i * 19} y2={30} stroke="#cfe7ff" strokeOpacity=".7" strokeWidth="1" style={{ animationDelay: `${(i * 137) % 900}ms` }} />
          ))}
        </g>
      )}
      {!sky.night && (
        <g className="pointer-events-none">
          {[560, 660, 760, 860].map((x) => (
            <polygon key={x} points={`${x},38 ${x + 80},38 ${x + 120},250 ${x + 20},250`} fill="url(#fp-beam)" />
          ))}
        </g>
      )}

      {/* Jam dinding: waktu sungguhan */}
      <g transform="translate(476 52)">
        <circle r="13" fill="#0f0b1e" stroke="#3a3160" strokeWidth="2" />
        <line y2="-7" stroke="#e9e6f5" strokeWidth="2" strokeLinecap="round" transform={`rotate(${(hour % 12) * 30 + minute / 2})`} />
        <line y2="-10" stroke="#c9b8ff" strokeWidth="1.2" strokeLinecap="round" transform={`rotate(${minute * 6})`} />
      </g>

      {/* Ruang kerja: meja, monitor, lampu */}
      {DESKS.map((d, i) => {
        const on = lit.includes(i);
        return (
          <g key={i}>
            {on && <circle cx={d.x + 30} cy={d.y - 36} r={56} fill="url(#fp-lamp)" className="studio-lamp" />}
            <rect x={d.x - 48} y={d.y - 54} width={96} height={30} rx={6} fill="#2a2142" />
            <rect x={d.x - 17} y={d.y - 50} width={34} height={15} rx={2.5} fill={on ? "#c9b8ff" : "#0f0b1e"} opacity={on ? 0.4 : 1} stroke="#3a3160" />
            <rect x={d.x - 12} y={d.y - 32} width={24} height={4} rx={2} fill="#3a3160" />
            <circle cx={d.x + 34} cy={d.y - 44} r={4} fill="#f2c46d" opacity={on ? 1 : 0.22} />
            <circle cx={d.x} cy={d.y} r={14} fill="#231b3a" />
          </g>
        );
      })}
      <g>
        <circle cx={44} cy={360} r={11} fill="#2e6b4f" />
        <circle cx={38} cy={352} r={7} fill="#3c8a66" />
      </g>

      {/* Perpustakaan: rak, meja baca, lampu hijau */}
      <rect x={540} y={30} width={420} height={48} rx={4} fill="#1f1736" />
      {SPINES.map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={1} fill={b.c} opacity=".55" />
      ))}
      <rect x={590} y={175} width={180} height={24} rx={6} fill="#2a2142" />
      <rect x={812} y={175} width={116} height={24} rx={6} fill="#2a2142" />
      {[640, 720, 870].map((x) => (
        <g key={x}>
          <circle cx={x} cy={187} r={22} fill="url(#fp-green)" />
          <rect x={x - 7} y={181} width={14} height={6} rx={3} fill="#7bd8b4" />
        </g>
      ))}

      {/* Meja diskusi: meja bundar di atas karpet */}
      {TABLES.map((t) => (
        <g key={t.id}>
          <circle cx={t.x} cy={t.y} r={58} fill="#ff9ab0" opacity=".05" />
          <circle cx={t.x} cy={t.y} r={30} fill="#2a2142" stroke="#ff9ab0" strokeOpacity=".28" strokeWidth="1.5" />
          <text x={t.x} y={t.y + 5} textAnchor="middle" fontSize="15">
            {t.id === "meja-kritik" ? "🎨" : t.id === "meja-harga" ? "💸" : "🌧️"}
          </text>
        </g>
      ))}

      {/* Ruang meeting: dinding kaca, papan tulis, meja panjang */}
      <rect {...rectOf("meeting")} rx={14} fill="none" stroke="#7bd8b4" strokeOpacity=".35" strokeWidth="2" strokeDasharray="0 0" />
      <rect x={812} y={304} width={146} height={30} rx={4} fill="#e9e6f5" opacity=".85" />
      {[
        [820, "#f2c46d"],
        [846, "#ff9ab0"],
        [872, "#7bd8b4"],
        [898, "#c9b8ff"],
      ].map(([x, c]) => (
        <rect key={x as number} x={x as number} y={309} width={20} height={20} rx={2} fill={c as string} transform={`rotate(${((x as number) % 7) - 3} ${(x as number) + 10} 319)`} />
      ))}
      <rect x={858} y={366} width={54} height={212} rx={10} fill="#22283a" />
      <circle cx={966} cy={604} r={5} fill={meetingBusy ? "#ff6b7a" : "#5fd3a2"} className={meetingBusy ? "studio-lamp" : undefined} />

      {/* Dapur & teras: meja bar, mesin kopi, tanaman, bean bag */}
      <rect x={36} y={416} width={176} height={40} rx={6} fill="#2a2142" />
      <rect x={50} y={421} width={30} height={30} rx={4} fill="#3a3160" />
      <g className="studio-steam" stroke="#e9e6f5" strokeOpacity=".5" strokeWidth="1.5" fill="none" strokeLinecap="round">
        <path d="M60 418c-3-5 3-7 0-12" />
        <path d="M70 418c-3-5 3-7 0-12" style={{ animationDelay: "0.8s" }} />
      </g>
      <rect x={96} y={428} width={22} height={14} rx={3} fill="#c9b8ff" opacity=".35" />
      <rect x={180} y={410} width={28} height={50} rx={4} fill="#231b3a" stroke="#3a3160" />
      <rect x={238} y={500} width={150} height={32} rx={9} fill="#2a2142" />
      {[440, 445].map((x, i) => (
        <circle key={i} cx={x} cy={i ? 575 : 500} r={20} fill="#3a2a55" />
      ))}
      <rect x={42} y={560} width={96} height={42} rx={14} fill="#2c2145" />
      {[
        [482, 420],
        [484, 604],
        [214, 604],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={11} fill="#2e6b4f" />
          <circle cx={x - 5} cy={y - 6} r={7} fill="#3c8a66" />
        </g>
      ))}

      {/* Dinding dan nama zona */}
      {ZONES.map((z) => (
        <g key={z.id}>
          <rect x={z.rect.x} y={z.rect.y} width={z.rect.w} height={z.rect.h} rx={14} fill="none" stroke={zone === z.id ? z.hue : "#2f2750"} strokeOpacity={zone === z.id ? 0.7 : 1} strokeWidth={zone === z.id ? 2.5 : 2} style={{ transition: "stroke 0.6s" }} />
          <text x={z.rect.x + 14} y={z.rect.y + z.rect.h - 12} fontSize="13" fontWeight="600" fill="#ffffff" fillOpacity={zone === z.id ? 0.85 : 0.45} letterSpacing=".5">
            {z.icon} {z.name}
          </text>
        </g>
      ))}

      {/* Saat kamu fokus, zona lain meredup: lampu ruangan dimatikan pelan */}
      {ZONES.map((z) => (
        <rect key={z.id} x={z.rect.x} y={z.rect.y} width={z.rect.w} height={z.rect.h} rx={14} fill="#05030a" opacity={focusing && z.id !== zone ? 0.5 : 0} style={{ transition: "opacity 1.2s" }} />
      ))}
    </svg>
  );
});

function rectOf(id: ZoneId) {
  const r = ZONE[id].rect;
  return { x: r.x, y: r.y, width: r.w, height: r.h };
}

