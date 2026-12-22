"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";
import type { SocialPlatform } from "@/lib/core/types";
import type { KartuData } from "@/lib/kartu/types";
import { cn } from "@/lib/utils";
import { bagianKartu, KartuSosial, type Diputar } from "./KartuSosial";
import { kunciKlien, type EntriKartu } from "./store";
import { susun, tinggiIdeal, type Bagian } from "./susun";

/**
 * Mosaik kartu: mengisi wadahnya persis, berapa pun jumlah platformnya.
 * Server memakai perkiraan ukuran (persen), lalu klien mengukur wadah dan
 * menyusun ulang. Kartu bergeser mulus saat platform ditambah atau dihapus.
 */

export interface Tambahan extends Bagian {
  id: string;
  isi: (w: number, h: number) => ReactNode;
}

const GAP = 10;

export function Mosaik({
  socials,
  kartu,
  owner,
  tambahan = [],
  tinggi = "penuh",
  perkiraan = { w: 1076, h: 280 },
  className,
}: {
  socials: [SocialPlatform, string][];
  kartu: Record<string, EntriKartu>;
  owner: string;
  tambahan?: Tambahan[];
  /** penuh: mengisi tinggi induk (HP: memanjang sesuai isi); isi: selalu memanjang sesuai isi */
  tinggi?: "penuh" | "isi";
  perkiraan?: { w: number; h: number };
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [ukur, setUkur] = useState<{ w: number; h: number } | null>(null);
  const [putar, setPutar] = useState<Diputar | null>(null);

  useEffect(() => {
    const n = el.current;
    if (!n) return;
    const baca = () => setUkur((u) => (u && Math.abs(u.w - n.clientWidth) < 1 && Math.abs(u.h - n.clientHeight) < 1 ? u : { w: n.clientWidth, h: n.clientHeight }));
    baca();
    const ro = new ResizeObserver(baca);
    ro.observe(n);
    return () => ro.disconnect();
  }, []);

  const daftar = useMemo(() => {
    const s = socials.map(([p, url]) => {
      const e = kartu[kunciKlien(p, url)];
      const data: KartuData | undefined = e?.kartu;
      return { id: p as string, ...bagianKartu(p, data), isi: (w: number, h: number) => <KartuSosial platform={p} url={url} data={data} memuat={e?.status === "memuat"} w={w} h={h} owner={owner} onPutar={(d) => setPutar((x) => (x?.embed.src === d.embed.src ? null : d))} diputar={putar?.embed.src ?? null} /> };
    });
    // yang paling kaya isi lebih dulu; urutan platform menentukan sisanya
    return [...s.sort((a, b) => b.bobot - a.bobot), ...tambahan];
  }, [socials, kartu, owner, tambahan, putar]);

  const W = ukur?.w || perkiraan.w;
  const auto = tinggiIdeal(daftar, ukur ? W : tinggi === "isi" ? perkiraan.w : 340);
  const H = tinggi === "isi" ? auto : ukur?.h || perkiraan.h;
  const kotak = useMemo(() => susun(daftar, W, H, GAP), [daftar, W, H]);

  return (
    <div ref={el} className={cn("mosaik relative", tinggi === "isi" ? "mosaik-isi" : "mosaik-penuh", className)} style={{ "--mosaik-auto": `${auto}px` } as CSSProperties}>
      {daftar.map((d, i) => {
        const k = kotak[i];
        const gaya = ukur ? { left: k.x, top: k.y, width: k.w, height: k.h } : { left: `${(k.x / W) * 100}%`, top: `${(k.y / H) * 100}%`, width: `${(k.w / W) * 100}%`, height: `${(k.h / H) * 100}%` };
        return <div key={d.id} className="mosaik-kartu absolute" style={gaya}>{d.isi(k.w, k.h)}</div>;
      })}
      <AnimatePresence>
        {putar && (
          <motion.div
            key={putar.embed.src}
            role="region"
            aria-label={`Memutar ${putar.judul}`}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className="absolute inset-x-0 bottom-0 z-30 mx-auto overflow-hidden rounded-2xl bg-[#121212] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.75)] ring-1 ring-white/15"
            style={putar.embed.video ? { width: Math.min(W, (H * 16) / 9), height: Math.min(H, (W * 9) / 16) } : { width: Math.min(W, 640), height: Math.min(H, putar.embed.height <= 175 ? putar.embed.height : 232) }}
          >
            {/* pemutar resmi baru dimuat setelah diminta: tanpa pelacak asing sebelum itu */}
            <iframe src={putar.embed.src + (putar.embed.video ? "&autoplay=1" : "")} title={`${putar.embed.title}: ${putar.judul}`} className="h-full w-full border-0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-presentation allow-forms" />
            <button type="button" onClick={() => setPutar(null)} aria-label="Tutup pemutar" className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur hover:bg-black"><X className="h-4 w-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
