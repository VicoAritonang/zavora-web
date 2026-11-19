"use client";

import { motion } from "motion/react";
import { MapPin, MessageCircle, Clock } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { SYMBOL_BOTTOM, SYMBOL_TOP } from "@/components/brand/Brand";
import { Avatar } from "@/components/ui/primitives";
import { getCreator } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { cn, hashString } from "@/lib/utils";
import type { Alamat } from "./store";

/** Pola cap unik dari handle: semacam kode pos kreator di balik kartu. */
function Cap({ handle, hue }: { handle: string; hue: number }) {
  const h = hashString(handle);
  return (
    <svg viewBox="0 0 70 70" className="h-full w-full" aria-hidden>
      <circle cx={35} cy={35} r={32} fill="none" stroke={`hsl(${hue} 60% 45%)`} strokeWidth={2} strokeDasharray="3 3" />
      {Array.from({ length: 25 }, (_, i) => ((h >>> i) & 1 ? <rect key={i} x={17 + (i % 5) * 7.5} y={17 + Math.floor(i / 5) * 7.5} width={6} height={6} rx={1} fill={`hsl(${hue} 55% 40%)`} /> : null))}
    </svg>
  );
}

export interface KartuProps {
  handle: string;
  role: string;
  pitch: string;
  karya: string[];
  alamat: Alamat;
  flipped?: boolean;
  className?: string;
  /** label sudut kanan atas, mis. "Kartu baru" */
  badge?: string;
}

/**
 * Kartu kreator: depan memperlihatkan karya dan Signal, belakang memuat alamat
 * dan cara menghubungi. Ukurannya mengikuti lebar wadah (rasio 5:7).
 */
export function KartuKreator({ handle, role, pitch, karya, alamat, flipped, className, badge }: KartuProps) {
  const c = getCreator(handle);
  const works = karya.map((id) => getKarya(id)).filter((k) => !!k).slice(0, 3);
  const face = "absolute inset-0 overflow-hidden rounded-[18px] border border-black/5 shadow-[0_18px_40px_-16px_rgb(18_19_26/0.45)] [backface-visibility:hidden]";
  return (
    <div className={cn("relative aspect-[5/7] w-full [perspective:1200px] [container-type:inline-size]", className)}>
      <motion.div className="relative h-full w-full [transform-style:preserve-3d]" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: "spring", stiffness: 140, damping: 18 }}>
        {/* depan */}
        <div className={face} style={{ background: `linear-gradient(165deg, hsl(${c.hue} 80% 95%), #fffdf8 46%)` }}>
          <div className="absolute inset-x-0 top-0 h-[34%]" style={{ background: `radial-gradient(120% 90% at 85% 0%, hsl(${c.hue} 85% 78%), hsl(${(c.hue + 40) % 360} 70% 88%) 60%, transparent)` }} />
          <svg viewBox="0 0 100 100" className="absolute -right-[6%] -top-[6%] h-[40%] w-[40%] opacity-20" aria-hidden fill={`hsl(${c.hue} 60% 40%)`}>
            <path d={SYMBOL_TOP} />
            <path d={SYMBOL_BOTTOM} opacity="0.6" />
          </svg>
          <div className="relative flex h-full flex-col p-[6cqw] text-[#12131a]">
            <div className="flex items-center justify-between">
              <span className="text-[3.6cqw] font-bold uppercase tracking-[0.16em] text-[#12131a]/55">Kartu Kreator</span>
              {badge && <span className="rounded-full bg-[#12131a] px-[2.4cqw] py-[0.6cqw] text-[3.2cqw] font-semibold text-white">{badge}</span>}
            </div>
            <div className="mt-[4cqw] flex items-center gap-[3cqw]">
              <Avatar handle={handle} size={56} className="!h-[17cqw] !w-[17cqw] ring-[1cqw] ring-white" />
              <div className="min-w-0">
                <p className="truncate font-display text-[7cqw] leading-tight">{c.name}</p>
                <p className="truncate text-[3.8cqw] text-[#12131a]/60">@{c.handle} · {c.crafts.map((x) => CRAFT_LABEL[x]).slice(0, 2).join(" · ")}</p>
              </div>
            </div>
            <p className="mt-[3.5cqw] w-fit max-w-full truncate rounded-full px-[3cqw] py-[1cqw] text-[3.6cqw] font-semibold" style={{ background: `hsl(${c.hue} 80% 92%)`, color: `hsl(${c.hue} 60% 32%)` }}>
              Untuk kursi: {role}
            </p>
            <div className="mt-[3.5cqw] grid grid-cols-3 gap-[1.8cqw]">
              {[0, 1, 2].map((i) => {
                const k = works[i];
                return (
                  <div key={i} className="aspect-square overflow-hidden rounded-[2.4cqw] bg-[#12131a]/5">
                    {k ? <KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} sizes="96px" /> : <span className="flex h-full items-center justify-center text-[3.2cqw] text-[#12131a]/35">karya</span>}
                  </div>
                );
              })}
            </div>
            <p className="mt-[3.5cqw] line-clamp-4 flex-1 font-display text-[4.6cqw] leading-snug text-[#12131a]/85">{pitch ? `“${pitch}”` : <span className="text-[#12131a]/35">Tulis kenapa kamu cocok…</span>}</p>
            <div className="mt-[2cqw] grid grid-cols-3 border-t border-[#12131a]/10 pt-[2.6cqw] text-center">
              {[
                [c.signal.minggu, "mgg berkarya"],
                [c.signal.kritikBerguna, "kritik berguna"],
                [c.signal.proyekRilis, "rilis"],
              ].map(([n, l]) => (
                <span key={l as string} className="tabular">
                  <b className="block text-[5cqw] leading-none">{n}</b>
                  <span className="text-[3cqw] text-[#12131a]/55">{l}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
        {/* belakang: alamat */}
        <div className={cn(face, "[transform:rotateY(180deg)]")} style={{ background: `repeating-linear-gradient(-45deg, hsl(${c.hue} 70% 96%) 0 10px, #fffdf8 10px 20px)` }}>
          <div className="relative flex h-full flex-col p-[6cqw] text-[#12131a]">
            <span className="text-[3.6cqw] font-bold uppercase tracking-[0.16em] text-[#12131a]/55">Alamat kreator</span>
            <p className="mt-[3cqw] font-display text-[7cqw] leading-tight">{c.name}</p>
            <p className="font-mono text-[3.8cqw] text-[#12131a]/65">zavora.id/@{c.handle}</p>
            <ul className="mt-[5cqw] space-y-[3cqw] text-[4.2cqw]">
              <li className="flex items-center gap-[2.4cqw]"><MapPin className="h-[5cqw] w-[5cqw] shrink-0" /> {alamat.kota || c.city}</li>
              <li className="flex items-center gap-[2.4cqw]"><MessageCircle className="h-[5cqw] w-[5cqw] shrink-0" /> {alamat.kanal}</li>
              <li className="flex items-center gap-[2.4cqw]"><Clock className="h-[5cqw] w-[5cqw] shrink-0" /> {alamat.jam}</li>
            </ul>
            <div className="mt-auto flex items-end justify-between">
              <p className="max-w-[60%] text-[3.2cqw] leading-snug text-[#12131a]/55">Kontak hanya terbuka untuk ketua Crew setelah kartu diterima.</p>
              <div className="h-[22cqw] w-[22cqw] rotate-[-8deg]"><Cap handle={handle} hue={c.hue} /></div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
