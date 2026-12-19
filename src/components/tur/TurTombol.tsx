"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { TUR, type TurId } from "./daftar";

/** Lapisan tur baru dimuat saat tombol ditekan. */
const TurLayar = dynamic(() => import("./TurLayar"), { ssr: false });

const KUNCI = (id: string) => `zavora-tur:${id}`;

/**
 * Tombol "?" untuk tur halaman. Belum pernah dibuka di peramban ini: tombolnya
 * berdenyut pelan sebagai petunjuk, tanpa membuka tur sendiri.
 */
export function TurTombol({ id, className }: { id: TurId; className?: string }) {
  const [buka, setBuka] = useState(false);
  const [baru, setBaru] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        setBaru(!localStorage.getItem(KUNCI(id)));
      } catch {}
    }, 0);
    return () => window.clearTimeout(t);
  }, [id]);
  const tutup = useCallback(() => {
    setBuka(false);
    setBaru(false);
    try {
      localStorage.setItem(KUNCI(id), "1");
    } catch {}
  }, [id]);
  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        aria-label={`Tur: ${TUR[id].judul}`}
        title="Tur singkat halaman ini"
        aria-expanded={buka}
        className={cn("relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-current/20 text-[15px] font-bold opacity-80 transition hover:opacity-100", className)}
      >
        ?
        {baru && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent motion-safe:animate-[pulse-dot_2s_infinite]" />}
      </button>
      {buka && <TurLayar id={id} onClose={tutup} />}
    </>
  );
}
